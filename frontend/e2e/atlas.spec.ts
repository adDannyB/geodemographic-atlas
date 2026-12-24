import { expect, test } from '@playwright/test'

test('renders OSM tiles and explores official census cells', async ({ page, request }) => {
  const errors: Error[] = []
  page.on('pageerror', failure => errors.push(failure))
  await page.goto('/')
  const map = page.getByRole('region', { name: 'Interaktive Karte' })
  await expect(map).toHaveAttribute('data-basemap-ready', 'true', { timeout: 45000 })
  await expect(page.getByRole('heading', { name: 'Osnabrück' })).toBeVisible()
  await expect(page.getByText('12.445 Rasterzellen')).toBeVisible()

  const canvas = map.locator('canvas')
  const box = (await canvas.boundingBox())!
  const details = page.getByRole('region', { name: 'Zelldetails' })
  const exportResponse = await request.get('/atlas/cells.geojson')
  const { features } = await exportResponse.json()
  let selected
  for (const [x, y] of [[.5, .5], [.54, .58], [.48, .48], [.56, .53], [.6, .48]]) {
    await canvas.click({ position: { x: box.width * x, y: box.height * y } })
    const code = details.locator('code')
    if (await code.count()) {
      const id = await code.textContent()
      selected = features.find(feature => feature.id === id)?.properties
      if (typeof selected?.population === 'number' && typeof selected?.average_age === 'number') break
    }
  }
  expect(typeof selected?.population).toBe('number')
  expect(typeof selected?.average_age).toBe('number')
  await expect(details).toContainText(`${selected.population.toLocaleString('de-DE')} Personen`)
  await expect(details).toContainText(`${selected.average_age.toLocaleString('de-DE', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  })} Jahre`)

  await page.getByRole('button', { name: 'Durchschnittsalter' }).click()
  const legend = page.getByRole('region', { name: 'Farblegende' })
  await expect(legend).toContainText('Jahre je Zelle')
  await expect(legend.getByTitle('≥ 60 Jahre')).toBeVisible()
  const grid = page.getByRole('switch', { name: 'Rastergrenzen' })
  await grid.check()
  await expect(grid).toBeChecked()
  const opacity = page.getByRole('slider', { name: 'Transparenz' })
  await opacity.fill('50')
  await expect(page.locator('output')).toHaveText('50 %')
  await page.getByRole('button', { name: 'Hell' }).click()
  await expect(map).toHaveAttribute('data-theme', 'light')
  await expect(map).toHaveAttribute('data-basemap-ready', 'true', { timeout: 45000 })
  await expect(details.locator('code')).toHaveText(selected.grid_id)
  await page.getByRole('button', { name: 'Datenquellen', exact: true }).click()
  const sources = page.getByRole('dialog')
  await expect(sources).toContainText('15. Mai 2022')
  await expect(sources).toContainText('Stadt Osnabrück')
  await expect(sources.getByText('© OpenStreetMap-Mitwirkende (ODbL)')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(sources).toBeHidden()
  await page.getByRole('button', { name: 'Zellauswahl schließen' }).click()
  await expect(details).toContainText('Wähle eine Rasterzelle')
  expect(errors).toEqual([])
})

test('keeps census cells available when the basemap style cannot load', async ({ page }) => {
  await page.route('https://tiles.openfreemap.org/styles/**', route => route.abort())
  await page.goto('/')
  const map = page.getByRole('region', { name: 'Interaktive Karte' })
  await expect(map).toHaveAttribute('data-ready', 'true')
  await expect(map.getByRole('status')).toContainText('Online-Grundkarte')
  await expect(page.getByRole('region', { name: 'Farblegende' })).toContainText('Personen je Zelle')
  const pending = page.waitForEvent('download')
  await map.getByRole('button', { name: 'Karte als PNG exportieren' }).click()
  expect((await pending).suggestedFilename()).toMatch(/flat-population\.png$/)
})
