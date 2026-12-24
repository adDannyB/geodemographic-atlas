import { expect, test } from '@playwright/test'
import type { Atlas, MapData } from '../src/data'

test('compares 2011 and 2022 on identical grid cells and exports the change map', async ({ page, request }) => {
  await page.addInitScript(() => {
    const labels: string[] = []
    Object.assign(window, { exportLabels: labels })
    const original = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      labels.push(args[0])
      original.apply(this, args)
    }
  })
  const raw: MapData['cells'] = await (await request.get('/atlas/cells.geojson')).json()
  const catalog: Atlas = await (await request.get('/atlas/catalog.json')).json()
  await page.goto('/')
  const map = page.getByRole('region', { name: 'Interaktive Karte' })
  await expect(map).toHaveAttribute('data-basemap-ready', 'true', { timeout: 45000 })
  const canvas = map.locator('canvas')
  const original = await canvas.screenshot()
  await page.getByRole('button', { name: 'Zeitvergleich', exact: true }).click()
  await expect(map).toHaveAttribute('data-mode', 'history')
  const controls = page.getByRole('region', { name: 'Zensus-Zeitvergleich' })
  const selector = controls.getByLabel('Vergleichsmerkmal')
  await expect(selector.locator('option')).toHaveCount(6)
  await expect(controls).toContainText('3.924 von 12.445 Zellen mit zwei Zahlenwerten')
  const legend = page.getByRole('region', { name: 'Legende der Veränderung' })
  await expect(legend).toContainText('2022 minus 2011')
  await expect(legend.getByRole('listitem')).toHaveCount(7)
  const colors = await legend.locator('li i').evaluateAll(items => items.map(item => getComputedStyle(item).backgroundColor))
  expect(new Set(colors).size).toBe(7)
  await expect(legend).toContainText('Kein Vergleichswert')
  await expect.poll(async () => (await canvas.screenshot()).equals(original)).toBe(false)

  const [west, south, east, north] = catalog.bounds as [number, number, number, number]
  const box = (await canvas.boundingBox())!
  const mercator = (latitude: number) => Math.log(Math.tan(Math.PI / 4 + latitude * Math.PI / 360)) * 180 / Math.PI
  const bottom = mercator(south)
  const top = mercator(north)
  const scale = Math.min((box.width - 96) / (east - west), (box.height - 96) / (top - bottom))
  const clickCell = async (id: string) => {
    const feature = raw.features.find(item => item.properties.grid_id === id)!
    const corners = feature.geometry.coordinates[0].slice(0, -1)
    const centerX = corners.reduce((sum, point) => sum + point[0], 0) / corners.length
    const centerY = corners.reduce((sum, point) => sum + mercator(point[1]), 0) / corners.length
    await canvas.click({ position: { x: box.width / 2 + (centerX - (west + east) / 2) * scale,
      y: box.height / 2 + ((top + bottom) / 2 - centerY) * scale } })
  }

  const details = page.getByRole('region', { name: 'Zelldetails Zeitvergleich' })
  await clickCell('CRS3035RES100mN3238000E4186000')
  await expect(details.locator('code')).toHaveText('CRS3035RES100mN3238000E4186000')
  await expect(details).toContainText('9. Mai 2011')
  await expect(details).toContainText('15. Mai 2022')
  await expect(details).toContainText('25 Personen')
  await expect(details).toContainText('38 Personen')
  await expect(details).toContainText('+13 Personen')

  let image = await canvas.screenshot()
  await controls.getByRole('button', { name: '2011', exact: true }).click()
  await expect(controls).toContainText('4.186 von 12.445 Zellen mit Zahlenwert')
  await expect(legend).toHaveCount(0)
  await expect.poll(async () => (await canvas.screenshot()).equals(image)).toBe(false)
  image = await canvas.screenshot()
  await controls.getByRole('button', { name: '2022', exact: true }).click()
  await expect(controls).toContainText('4.138 von 12.445 Zellen mit Zahlenwert')
  await expect.poll(async () => (await canvas.screenshot()).equals(image)).toBe(false)
  await controls.getByRole('button', { name: 'Veränderung', exact: true }).click()
  await selector.selectOption('age_under_18')
  await expect(controls).toContainText('2.380 von 12.445 Zellen mit zwei Zahlenwerten')
  await expect(details).toContainText('+9 Personen')
  await selector.selectOption('age_65_plus')
  await expect(details.getByText('0 Personen', { exact: true })).toBeVisible()

  await selector.selectOption('population')
  const missing = raw.features.find(item => item.properties.historical_population_status === 'uninhabited_or_suppressed' &&
    typeof item.properties.population === 'number' && item.properties.area_share === 1)!
  await clickCell(missing.properties.grid_id)
  await expect(details.locator('code')).toHaveText(missing.properties.grid_id)
  await expect(details).toContainText('Unbewohnt oder geheim zu halten')
  await expect(details).toContainText('Nicht berechenbar')

  const pending = page.waitForEvent('download')
  await map.getByRole('button', { name: 'Karte als PNG exportieren' }).click()
  expect((await pending).suggestedFilename()).toMatch(/history-population-change\.png$/)
  const labels = await page.evaluate(() => (window as unknown as { exportLabels: string[] }).exportLabels.join(' '))
  for (const text of ['2022 minus 2011', '9. Mai 2011', '15. Mai 2022', 'Zensus 2011', 'SAFE', 'Cell-Key']) {
    expect(labels).toContain(text)
  }
})
