import { expect, test } from '@playwright/test'
import type { Atlas, MapData } from '../src/data'

test('explores validated census types, cell assignments and exclusions', async ({ page, request }) => {
  const catalog: Atlas = await (await request.get('/atlas/catalog.json')).json()
  const cells: MapData['cells'] = await (await request.get('/atlas/cells.geojson')).json()
  const typology = catalog.typology!
  await page.goto('/')
  const map = page.getByRole('region', { name: 'Interaktive Karte' })
  await expect(map).toHaveAttribute('data-basemap-ready', 'true', { timeout: 45000 })
  const canvas = map.locator('canvas')
  const baseline = await canvas.screenshot()
  await page.getByRole('button', { name: 'Typologie', exact: true }).click()
  await expect(map).toHaveAttribute('data-mode', 'typology')
  const legend = page.getByRole('region', { name: 'Legende der Gebietstypen' })
  await expect(legend).toContainText('2.652 von 12.445 Zellen typisiert')
  await expect(legend).toContainText('Ohne Typ')
  await expect(legend.getByRole('button')).toHaveCount(2)
  await expect.poll(async () => (await canvas.screenshot()).equals(baseline)).toBe(false)
  const unfiltered = await canvas.screenshot()
  const type = typology.profiles[0]
  const filter = legend.getByRole('button', { name: new RegExp(type.label) })
  await filter.click()
  await expect(filter).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(async () => (await canvas.screenshot()).equals(unfiltered)).toBe(false)
  const profile = page.getByRole('region', { name: 'Typologieprofil' })
  await expect(profile).toContainText(type.label)
  await expect(profile.getByRole('columnheader', { name: 'Typmedian' })).toBeVisible()
  await expect(profile).toContainText('113,42')
  await filter.click()
  await expect(filter).toHaveAttribute('aria-pressed', 'false')

  await legend.getByText('Modell und Validierung', { exact: true }).click()
  await expect(legend).toContainText('0,305')
  await expect(legend).toContainText('0,971')
  await expect(legend).toContainText('0,811')
  await expect(legend.getByRole('row')).toHaveCount(6)

  const [west, south, east, north] = catalog.bounds as [number, number, number, number]
  const box = (await canvas.boundingBox())!
  const mercator = (latitude: number) => Math.log(Math.tan(Math.PI / 4 + latitude * Math.PI / 360)) * 180 / Math.PI
  const bottom = mercator(south)
  const top = mercator(north)
  const scale = Math.min((box.width - 96) / (east - west), (box.height - 96) / (top - bottom))
  const clickCell = async (item: MapData['cells']['features'][number]) => {
    const corners = item.geometry.coordinates[0].slice(0, -1)
    const x = corners.reduce((sum, point) => sum + point[0], 0) / corners.length
    const y = corners.reduce((sum, point) => sum + mercator(point[1]), 0) / corners.length
    await canvas.click({ position: { x: box.width / 2 + (x - (west + east) / 2) * scale,
      y: box.height / 2 + ((top + bottom) / 2 - y) * scale } })
    await expect(profile.locator('code')).toHaveText(item.properties.grid_id)
  }
  const member = cells.features.find(feature => feature.properties.typology_id === type.id && feature.properties.area_share === 1)!
  await clickCell(member)
  await expect(profile).toContainText(type.label)
  await expect(profile.getByRole('columnheader', { name: 'Zelle', exact: true })).toBeVisible()
  const empty = cells.features.find(feature => feature.properties.typology_status === 'below_threshold' && feature.properties.area_share === 1)!
  await clickCell(empty)
  await expect(profile).toContainText('Unter 20 veröffentlichte Einwohner')
  const missing = cells.features.find(feature => feature.properties.typology_id === undefined &&
    feature.properties.typology_status === undefined && feature.properties.area_share === 1)!
  await clickCell(missing)
  await expect(profile).toContainText('Mindestens ein benötigter Zahlenwert fehlt')

  const pending = page.waitForEvent('download')
  await map.getByRole('button', { name: 'Karte als PNG exportieren' }).click()
  expect((await pending).suggestedFilename()).toMatch(/typology-2022\.png$/)
})
