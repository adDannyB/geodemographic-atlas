import { expect, test } from '@playwright/test'
import type { AreaProfile, Atlas, MapData } from '../src/data'

test('renders the housing layers, OSM overlays and profiles for both territorial levels', async ({ page, request }) => {
  const errors: Error[] = []
  page.on('pageerror', failure => errors.push(failure))
  await page.goto('/')
  const map = page.getByRole('region', { name: 'Interaktive Karte' })
  await expect(map).toHaveAttribute('data-basemap-ready', 'true', { timeout: 45000 })
  const canvas = map.locator('canvas')
  const layers = page.getByRole('combobox', { name: 'Weitere Kartenebenen' })
  const legend = page.getByRole('region', { name: 'Farblegende' })
  const housing = [
    ['net_rent', 'Nettokaltmiete je m²', '€/m²'],
    ['ownership_rate', 'Eigentümerquote', '%'],
    ['vacancy_rate', 'Leerstandsquote', '%'],
    ['dwelling_area', 'Wohnfläche je Wohnung', 'm²'],
  ]
  for (const [id, label, unit] of housing) {
    const before = await canvas.screenshot()
    await layers.selectOption(id)
    await expect(legend).toContainText(label)
    await expect(legend).toContainText(unit)
    await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false)
  }

  for (const [file, name] of [['buildings', 'OSM-Gebäude'], ['green', 'OSM-Grünflächen'], ['poi', 'OSM-POIs']]) {
    const before = await canvas.screenshot()
    const download = page.waitForResponse(response => response.url().endsWith(`/atlas/${file}.geojson`))
    const toggle = page.getByRole('switch', { name, exact: true })
    await toggle.check()
    const response = await download
    expect(response.ok()).toBe(true)
    const { features } = await response.json()
    expect(features.length).toBeGreaterThan(0)
    await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false)
    if (file !== 'poi') await toggle.uncheck()
  }

  const response = await request.get('/atlas/catalog.json')
  const catalog: Atlas = await response.json()
  const bounds = catalog.bounds as [number, number, number, number]
  const pois = await request.get('/atlas/poi.geojson')
  const { features } = await pois.json()
  const screen = (await canvas.boundingBox())!
  const mercator = (latitude: number) => Math.log(Math.tan(Math.PI / 4 + latitude * Math.PI / 360)) * 180 / Math.PI
  const bottom = mercator(bounds[1])
  const top = mercator(bounds[3])
  const centerX = (bounds[0] + bounds[2]) / 2
  const scale = Math.min((screen.width - 96) / (bounds[2] - bounds[0]), (screen.height - 96) / (top - bottom))
  const poi = features.find(feature => {
    const [lon, lat] = feature.geometry.coordinates
    return feature.properties.name && Math.abs(centerX - lon) < .02 && Math.abs(mercator(lat) - (top + bottom) / 2) < .02
  })
  expect(poi).toBeDefined()
  const [lon, lat] = poi.geometry.coordinates
  await canvas.click({ position: { x: screen.width / 2 + (lon - centerX) * scale,
    y: screen.height / 2 + ((top + bottom) / 2 - mercator(lat)) * scale } })
  await expect(map.locator('.maplibregl-popup-content')).toContainText('OpenStreetMap')
  await page.getByRole('switch', { name: 'OSM-POIs' }).uncheck()

  const cellResponse = await request.get('/atlas/cells.geojson')
  const cells: MapData['cells'] = await cellResponse.json()
  const dwelling = cells.features.find(feature => {
    const [lon, lat] = feature.geometry.coordinates[0][0]
    return typeof feature.properties.dwelling_area === 'number' && Math.abs(centerX - lon) < .02 &&
      Math.abs(mercator(lat) - (top + bottom) / 2) < .02
  })!
  const vertices = dwelling.geometry.coordinates[0].slice(0, -1)
  const dwellingX = vertices.reduce((sum, position) => sum + position[0], 0) / vertices.length
  const dwellingY = vertices.reduce((sum, position) => sum + mercator(position[1]), 0) / vertices.length
  await canvas.click({ position: { x: screen.width / 2 + (dwellingX - centerX) * scale,
    y: screen.height / 2 + ((top + bottom) / 2 - dwellingY) * scale } })
  const details = page.getByRole('region', { name: 'Zelldetails' })
  await expect(details.locator('code')).toHaveText(dwelling.properties.grid_id)
  const publishedArea = Number(dwelling.properties.dwelling_area).toLocaleString('de-DE', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  })
  await expect(details).toContainText(`${publishedArea} m²`)

  const level = page.getByLabel('Gebietsebene')
  const primary = page.getByLabel('Profilgebiet')
  const compare = page.getByLabel('Vergleichsgebiet')
  const profile = page.getByRole('region', { name: 'Gebietsprofil' })
  const profileResponse = await request.get('/atlas/profiles.json')
  const profiles: AreaProfile[] = await profileResponse.json()
  await level.selectOption('neighborhoods')
  await expect(primary.locator('option')).toHaveCount(24)
  await expect.poll(async () => {
    await canvas.click({ position: { x: screen.width / 2, y: screen.height / 2 } })
    return primary.inputValue()
  }).toMatch(/^neighborhoods:/)
  await expect(profile.getByRole('heading', { name: 'Gebietsprofil' })).toBeVisible()

  for (const [areaLevel, count] of [['neighborhoods', 23], ['districts', 118]] as const) {
    await level.selectOption(areaLevel)
    await expect(primary.locator('option')).toHaveCount(count + 1)
    const [a, b] = profiles.filter(item => item.level === areaLevel)
    await primary.selectOption(a.area_id)
    await compare.selectOption(b.area_id)
    await expect(profile.getByRole('heading', { name: 'Gebietsvergleich' })).toBeVisible()
    const inhabitants = profile.getByRole('row', { name: /Einwohner im Raster/ })
    await expect(inhabitants.getByRole('cell').first()).toContainText(a.census.population.value!.toLocaleString('de-DE'))
    await expect(inhabitants.getByRole('cell').nth(1)).toContainText(b.census.population.value!.toLocaleString('de-DE'))
    await expect(profile.getByRole('row', { name: /Kartierte POIs je km²/ })).toBeAttached()
  }
  await level.selectOption('')
  await expect(profile).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Zelldetails' })).toBeAttached()
  await page.getByRole('button', { name: 'Datenquellen', exact: true }).click()
  const dialog = page.getByRole('dialog')
  for (const label of ['Stadtteile', 'Statistische Bezirke', 'Gebäude, Grünflächen und POIs', 'Eigentümerquote']) {
    await expect(dialog.getByRole('heading', { name: label, exact: true })).toBeAttached()
  }
  expect(errors).toEqual([])
})
