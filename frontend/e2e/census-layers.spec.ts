import { expect, test } from '@playwright/test'
import type { Cell, MapData } from '../src/data'

test('renders age, household and family layers from the official Osnabrück export', async ({ page, request }) => {
  const exportResponse = await request.get('/atlas/cells.geojson')
  const { features }: MapData['cells'] = await exportResponse.json()
  const cells = new Map(features.map(feature => [feature.properties.grid_id, feature.properties]))
  await page.goto('/')

  const map = page.getByRole('region', { name: 'Interaktive Karte' })
  await expect(map).toHaveAttribute('data-basemap-ready', 'true', { timeout: 45000 })
  const canvas = map.locator('canvas')
  const layers = page.getByRole('combobox', { name: 'Weitere Kartenebenen' })
  const legend = page.getByRole('region', { name: 'Farblegende' })
  const details = page.getByRole('region', { name: 'Zelldetails' })
  await expect(layers.locator('optgroup')).toHaveCount(4)
  const options = layers.locator('optgroup option')
  await expect(options).toHaveCount(32)
  for (const { id, label } of await options.evaluateAll(nodes => nodes.map(node => {
    const option = node as HTMLOptionElement
    return { id: option.value, label: option.label }
  }))) {
    await layers.selectOption(id)
    await expect(legend.getByText(label, { exact: true })).toBeVisible()
  }

  const examples = [
    { id: 'age_under_18', label: 'Unter 18 Jahre', unit: 'Personen', precision: 0 },
    { id: 'average_household_size', label: 'Durchschnittliche Haushaltsgröße', unit: 'Personen pro Haushalt', precision: 2 },
    { id: 'households_1', label: '1 Person', unit: 'Haushalte', precision: 0 },
    { id: 'families_married_minor_child', label: 'Ehepaare mit mindestens einem Kind unter 18', unit: 'Kernfamilien', precision: 0 },
  ]
  const bounds = (await canvas.boundingBox())!
  let selected: Cell | undefined
  for (const [x, y] of [[.5, .5], [.54, .58], [.48, .48], [.56, .53], [.6, .48], [.52, .55], [.45, .55]]) {
    await canvas.click({ position: { x: bounds.width * x, y: bounds.height * y } })
    const code = details.locator('code')
    if (await code.count()) {
      selected = cells.get((await code.textContent())!)
      if (examples.every(example => typeof selected?.[example.id] === 'number')) break
    }
  }
  expect(examples.every(example => typeof selected?.[example.id] === 'number')).toBe(true)

  for (const example of examples) {
    const before = await canvas.screenshot()
    await layers.selectOption(example.id)
    await expect(legend).toContainText(example.label)
    await expect(legend).toContainText(example.unit)
    const formatted = (selected![example.id] as number).toLocaleString('de-DE', {
      minimumFractionDigits: example.precision, maximumFractionDigits: example.precision,
    })
    await expect(details.locator('dl').first()).toContainText(`${formatted} ${example.unit}`)
    await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false)
  }

  await layers.selectOption('families_registered_adult_children')
  await expect(legend).toContainText('Ohne eindeutigen Zahlenwert')
  await expect(legend).toContainText('keine veröffentlichten Zahlenwerte')
  await expect(details.locator('dl').first()).toContainText('Genau null oder auf null geändert')
  await expect(details.locator('dl').first().locator('strong')).toHaveCount(0)
  await details.getByText('Weitere Werte · Familienstruktur').click()
  await expect(details.getByText('Kernfamilien insgesamt', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Datenquellen', exact: true }).click()
  const sources = page.getByRole('dialog')
  for (const source of ['Alter in fünf Altersklassen', 'Größe des privaten Haushalts', 'Typ der Kernfamilie nach Kindern']) {
    await expect(sources.getByRole('heading', { name: source, exact: true })).toBeAttached()
  }
})
