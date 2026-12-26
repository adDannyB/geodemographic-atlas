import type { ExpressionSpecification } from 'maplibre-gl'
import { number, type HistoryIndicator, type Indicator, type Typology } from './data'

export type ViewMode = 'flat' | '3d' | 'bivariate' | 'history' | 'typology'
export const modeLabels: Record<ViewMode, string> = {
  flat: '2D', '3d': '3D', bivariate: 'Bivariat', history: 'Zeitvergleich', typology: 'Typologie',
}
export type HistoryLayer = 'change' | '2011' | '2022'
export const historyLabels: Record<HistoryLayer, string> = { change: 'Veränderung', '2011': '2011', '2022': '2022' }
export const signedNumber = new Intl.NumberFormat('de-DE', { signDisplay: 'exceptZero' })
export const noValueColor = '#8f9990'
export const heightIndicator = 'population'
export const metersPerPerson = 2
export const bivariateRows = [2, 1, 0]
export const bivariateColumns = [0, 1, 2]

const pairColors = [
  '#e8e8e8', '#b5cfe3', '#6da4d4',
  '#e4b7ce', '#ab9fc8', '#617dbb',
  '#ce77a5', '#975f9c', '#513b79',
]

export function pairColor(x: number, y: number) {
  return pairColors[x + y * 3]
}

export function bivariateBreaks(indicator: Indicator): [number, number] {
  return [indicator.breaks[1], indicator.breaks[2]]
}

export function rangeLabels(breaks: number[]) {
  return [
    `< ${number.format(breaks[0])}`,
    ...breaks.slice(1).map((end, index) => `${number.format(breaks[index])}–<${number.format(end)}`),
    `≥ ${number.format(breaks.at(-1)!)}`,
  ]
}

export function noValue(id: string): ExpressionSpecification {
  return ['==', ['get', id], null]
}

function numericValue(id: string): ExpressionSpecification {
  return ['number', ['get', id], 0]
}

export function singleColor(id: string, { palette, breaks }: Pick<Indicator, 'palette' | 'breaks'>): ExpressionSpecification {
  const steps = breaks.flatMap((threshold, index) => [threshold, palette[index + 1]])
  return ['case', noValue(id), noValueColor,
    ['step', numericValue(id), palette[0], ...steps]] as ExpressionSpecification
}

export function historyProperty(indicator: string, layer: HistoryLayer) {
  if (layer === '2011') return `historical_${indicator}`
  if (layer === 'change') return `change_${indicator}`
  return indicator
}

export function changeScale(entry: HistoryIndicator) {
  const [low, high] = entry.historical.positive_breaks
  const interval = (from: number, to: number) => `${signedNumber.format(from)} bis ${signedNumber.format(to)}`
  return {
    breaks: [1 - high, 1 - low, 0, 1, low, high],
    palette: ['#9c452c', '#d78161', '#f2c5a5', '#ecede2', '#a6d8d1', '#54aaa7', '#257476'],
    labels: [
      `≤ ${signedNumber.format(-high)}`, interval(1 - high, -low), interval(1 - low, -1), '0',
      interval(1, low - 1), interval(low, high - 1), `≥ ${signedNumber.format(high)}`,
    ],
  }
}

export function typologyColor(typology: Typology): ExpressionSpecification {
  const [first, ...others] = typology.profiles
  return ['match', ['get', 'typology_id'], first.id, first.color,
    ...others.flatMap(type => [type.id, type.color]), noValueColor]
}

export function bivariateColor(x: string, y: string, indicators: Record<string, Indicator>): ExpressionSpecification {
  const bin = (id: string): ExpressionSpecification => {
    const [low, high] = bivariateBreaks(indicators[id])
    return ['step', numericValue(id), 0, low, 1, high, 2]
  }
  const matches = pairColors.slice(1).flatMap((color, index) => [index + 1, color])
  return ['case', ['any', noValue(x), noValue(y)], noValueColor,
    ['match', ['+', bin(x), ['*', bin(y), 3]], 0, pairColors[0], ...matches, noValueColor]]
}

export const extrusionHeight: ExpressionSpecification = ['*', numericValue(heightIndicator), metersPerPerson]
