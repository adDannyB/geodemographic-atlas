import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const mapRegion = (page: Page) => page.getByRole('region', { name: 'Interaktive Karte' })

async function openAtlas(page: Page) {
  await page.goto('/')
  const map = mapRegion(page)
  await expect(map).toHaveAttribute('data-basemap-ready', 'true', { timeout: 45000 })
  return map
}

test('rotates, tilts and explores the population columns in 3D', async ({ page }) => {
  const map = await openAtlas(page)
  const canvas = map.locator('canvas')
  const flat = await canvas.screenshot()
  await page.getByRole('button', { name: '3D', exact: true }).click()
  await expect(map).toHaveAttribute('data-mode', '3d')
  await expect(page.getByText('2 m je veröffentlichter Person.', { exact: false })).toBeVisible()
  const pitch = page.getByRole('slider', { name: 'Kameraneigung' })
  const bearing = page.getByRole('slider', { name: 'Kameradrehung' })
  await expect(pitch).toHaveValue('52')
  await expect(bearing).toHaveValue('-24')
  await expect.poll(async () => (await canvas.screenshot()).equals(flat)).toBe(false)
  const initialPerspective = await canvas.screenshot()
  await pitch.fill('35')
  await bearing.fill('42')
  await expect(pitch).toHaveValue('35')
  await expect(bearing).toHaveValue('42')
  await expect.poll(async () => (await canvas.screenshot()).equals(initialPerspective)).toBe(false)
  await page.getByRole('button', { name: 'Durchschnittsalter', exact: true }).click()
  await map.getByRole('button', { name: 'Stadtgebiet einpassen' }).click()
  await expect(pitch).toHaveValue('52')
  await expect(bearing).toHaveValue('-24')
  const box = (await canvas.boundingBox())!
  await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } })
  const details = page.getByRole('region', { name: 'Zelldetails' })
  await expect(details.locator('code')).toHaveText(/^CRS3035RES100m/)
  await expect(details).toContainText('Farbe · Durchschnittsalter')
  await expect(details).toContainText('Höhe · Einwohnerzahl')
  await page.getByRole('button', { name: '2D', exact: true }).click()
  await expect(map).toHaveAttribute('data-mode', 'flat')
  await expect(pitch).toHaveCount(0)
})

test('applies nine bivariate classes, labels both axes and updates cell values', async ({ page }) => {
  const map = await openAtlas(page)
  const canvas = map.locator('canvas')
  const before = await canvas.screenshot()
  await page.getByRole('button', { name: 'Bivariat', exact: true }).click()
  const legend = page.getByRole('region', { name: 'Bivariate Farblegende' })
  await expect(legend).toContainText('X → Einwohnerzahl (Personen)')
  await expect(legend).toContainText('Y ↑ Durchschnittsalter (Jahre)')
  await expect(legend.getByRole('columnheader', { name: '25–<75', exact: true })).toBeVisible()
  await expect(legend.getByRole('rowheader', { name: '40–<50', exact: true })).toBeVisible()
  await expect(legend.getByRole('cell')).toHaveCount(9)
  const palette = await legend.locator('td').evaluateAll(cells => cells.map(cell => getComputedStyle(cell).backgroundColor))
  expect(new Set(palette).size).toBe(9)
  await expect(legend.getByText('Mindestens ein Wert fehlt oder ist uneindeutig')).toBeVisible()
  await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false)

  const pairs = await canvas.screenshot()
  await page.getByLabel('Merkmal Y').selectOption('net_rent')
  await expect(legend).toContainText('Y ↑ Nettokaltmiete je m² (€/m²)')
  await expect.poll(async () => (await canvas.screenshot()).equals(pairs)).toBe(false)
  await page.getByLabel('Merkmal X').selectOption('net_rent')
  await expect(page.getByLabel('Merkmal Y')).toHaveValue('population')
  const box = (await canvas.boundingBox())!
  await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } })
  const details = page.getByRole('region', { name: 'Zelldetails' })
  await expect(details.locator('code')).toHaveText(/^CRS3035RES100m/)
  await expect(details).toContainText('X · Nettokaltmiete je m²')
  await expect(details).toContainText('Y · Einwohnerzahl')
})

test('downloads a composed PNG of the current view with legend, source and dates', async ({ page, request }) => {
  await page.addInitScript(() => {
    const labels: string[] = []
    Object.assign(window, { exportLabels: labels })
    const original = CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      labels.push(args[0])
      original.apply(this, args)
    }
  })
  const map = await openAtlas(page)
  const button = map.getByRole('button', { name: 'Karte als PNG exportieren' })
  await page.getByRole('button', { name: 'Bivariat', exact: true }).click()
  const overlay = page.waitForResponse(response => response.url().endsWith('/atlas/poi.geojson'))
  await page.getByRole('switch', { name: 'OSM-POIs' }).check()
  expect((await overlay).ok()).toBe(true)
  await page.getByLabel('Gebietsebene').selectOption('neighborhoods')
  await page.getByLabel('Profilgebiet').selectOption({ label: 'Innenstadt' })
  const pending = page.waitForEvent('download')
  await button.click()
  const download = await pending
  expect(download.suggestedFilename()).toMatch(/bivariate-population-average_age\.png$/)
  const png = await readFile(await download.path())
  expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  const width = png.readUInt32BE(16)
  const height = png.readUInt32BE(20)
  expect(width).toBeGreaterThanOrEqual(720)
  expect(height).toBeGreaterThan((await map.boundingBox())!.height)
  const paint = await page.evaluate(async (encoded) => {
    const bitmap = await createImageBitmap(await (await fetch('data:image/png;base64,' + encoded)).blob())
    const image = document.createElement('canvas')
    image.width = bitmap.width
    image.height = bitmap.height
    const context = image.getContext('2d')!
    context.drawImage(bitmap, 0, 0)
    const pixels = context.getImageData(0, Math.round(image.height * .2), image.width, Math.round(image.height * .3)).data
    const colors = new Set<number>()
    for (let i = 0; i < pixels.length; i += 28) colors.add(pixels[i] * 65536 + pixels[i + 1] * 256 + pixels[i + 2])
    return colors.size
  }, png.toString('base64'))
  expect(paint).toBeGreaterThan(100)
  const catalog = await (await request.get('/atlas/catalog.json')).json()
  const osmDate = new Intl.DateTimeFormat('de-DE', { dateStyle: 'long', timeZone: 'UTC' })
    .format(new Date(catalog.spatial.osm.snapshot))
  const labels = await page.evaluate(() => (window as unknown as { exportLabels: string[] }).exportLabels.join(' '))
  for (const label of [
    'Osnabrück · Bivariat', 'Farblegende', 'X → Einwohnerzahl', 'Y ↑ Durchschnittsalter',
    '15. Mai 2022', 'Statistische Ämter des Bundes und der Länder', 'Stadt Osnabrück',
    'BBBike', 'OSM-POIs', osmDate, 'OpenFreeMap', 'Profilgebiet (gelb) · Innenstadt', 'OpenStreetMap-Mitwirkende',
  ]) expect(labels).toContain(label)
  await expect(map.getByText('PNG erstellt.')).toBeVisible()

  await page.getByRole('button', { name: '3D', exact: true }).click()
  await expect(page.getByRole('slider', { name: 'Kameraneigung' })).toHaveValue('52')
  const png3d = page.waitForEvent('download')
  await button.click()
  expect((await png3d).suggestedFilename()).toMatch(/3d-population\.png$/)
  const perspectiveLabels = await page.evaluate(() => (window as unknown as { exportLabels: string[] }).exportLabels.join(' '))
  expect(perspectiveLabels).toContain('Säulenhöhe · 2 m je veröffentlichter Person')
})
