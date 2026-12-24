import type { ExpressionSpecification } from 'maplibre-gl'
import { number, type Indicator } from './data'

export type ViewMode = 'flat' | '3d' | 'bivariate'
export const modeLabels: Record<ViewMode, string> = { flat: '2D', '3d': '3D', bivariate: 'Bivariat' }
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

export function singleColor(id: string, indicator: Indicator): ExpressionSpecification {
  const { palette, breaks } = indicator
  const steps = breaks.flatMap((threshold, index) => [threshold, palette[index + 1]])
  return ['case', noValue(id), noValueColor,
    ['step', numericValue(id), palette[0], ...steps]] as ExpressionSpecification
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
