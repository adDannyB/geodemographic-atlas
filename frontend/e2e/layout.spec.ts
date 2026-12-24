import { expect, test } from '@playwright/test'

test('keeps the map and its controls reachable on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const map = page.getByRole('region', { name: 'Interaktive Karte' })
  await expect(map).toHaveAttribute('data-basemap-ready', 'true', { timeout: 45000 })
  await expect(page.getByRole('heading', { name: 'Osnabrück' })).toBeVisible()
  expect(await page.locator('body').evaluate(body => body.scrollWidth)).toBe(390)
  await page.getByRole('button', { name: 'Durchschnittsalter' }).click()
  await expect(page.getByRole('region', { name: 'Farblegende' })).toContainText('Jahre je Zelle')
  await page.getByLabel('Gebietsebene').selectOption('neighborhoods')
  await page.getByLabel('Profilgebiet').selectOption({ label: 'Innenstadt' })
  await page.getByLabel('Vergleichsgebiet').selectOption({ label: 'Weststadt' })
  await expect(page.getByRole('heading', { name: 'Gebietsvergleich' })).toBeVisible()
  expect(await page.locator('body').evaluate(body => body.scrollWidth)).toBe(390)
})
