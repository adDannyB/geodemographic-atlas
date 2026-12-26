import type { Map } from 'maplibre-gl'
import type { AreaSelection } from './AreaExplorer'
import type { HistorySelection } from './HistoryControls'
import { date, osmLabels, type MapData, type OsmLayer, type Source } from './data'
import {
  bivariateBreaks, bivariateColumns, bivariateRows, heightIndicator, metersPerPerson,
  changeScale, historyLabels, modeLabels, noValueColor, pairColor, rangeLabels, type ViewMode,
} from './visualization'

type ExportOptions = {
  data: MapData
  mode: ViewMode
  indicator: string
  secondary: string
  history: HistorySelection
  activeType: string | null
  basemapReady: boolean
  areas: AreaSelection
  osm: OsmLayer[]
}

function waitForFrame<T>(map: Map, event: 'idle' | 'render', action: () => T) {
  return new Promise<T>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      map.off(event, complete)
      reject(new Error('Die Karte rendert noch. Bitte versuche den Export erneut.'))
    }, 8000)
    function complete() {
      window.clearTimeout(timeout)
      try {
        resolve(action())
      } catch (error) {
        reject(error)
      }
    }
    map.once(event, complete)
    map.triggerRepaint()
  })
}

function exportLayout(context: CanvasRenderingContext2D, width: number, options: ExportOptions, draw: boolean) {
  const { data: { catalog, spatial }, mode, indicator, secondary, history, activeType, areas, osm, basemapReady } = options
  const typology = mode === 'typology' ? catalog.typology : undefined
  const historical = mode === 'history' ? catalog.history?.indicators[history.indicator] : undefined
  const x = catalog.indicators[historical ? history.indicator : indicator]
  const y = catalog.indicators[secondary]
  const margin = 24
  let cursor = 0

  const text = (value: string, size = 14, bold = false, color = '#d9e3db') => {
    context.font = `${bold ? 600 : 400} ${size}px system-ui`
    context.fillStyle = color
    const lines: string[] = []
    let line = ''
    for (const word of value.split(' ')) {
      const next = line ? `${line} ${word}` : word
      if (line && context.measureText(next).width > width - margin * 2) {
        lines.push(line)
        line = word
      } else {
        line = next
      }
    }
    lines.push(line)
    for (const part of lines) {
      if (draw) context.fillText(part, margin, cursor + size)
      cursor += size + 5
    }
  }

  const swatch = (color: string, left: number, top: number, w: number, h: number) => {
    if (!draw) return
    context.fillStyle = color
    context.fillRect(left, top, w, h)
  }

  const source = (item: Source) => {
    const retrieved = item.retrieved_at ? ` · Abruf ${date(item.retrieved_at)}` : ''
    return `${item.attribution}${retrieved} · ${item.license}`
  }

  return {
    header() {
      cursor = 16
      text(`${catalog.region.name} · ${modeLabels[mode]}`, 28, true, '#f2f6ec')
      text(typology ? 'Gebietstypen aus vier Zensusmerkmalen' : historical ? `${x.label} · ${historyLabels[history.layer]} (2011 → 2022)` :
        mode === 'bivariate' ? `${x.label} × ${y.label}` : x.label, 16, true)
      text(`GeoDemographic Atlas · INSPIRE-Raster ${catalog.resolution_m} × ${catalog.resolution_m} m`)
      return cursor + 14
    },
    footer(mapBottom: number) {
      cursor = mapBottom + 18
      text('Farblegende', 16, true, '#f2f6ec')
      if (typology) {
        for (const profile of typology.profiles) {
          text(`${profile.label} · ${profile.cells.toLocaleString('de-DE')} Zellen`)
          swatch(profile.color, width - margin - 14, cursor - 15, 14, 11)
        }
        text(`Grau · unvollständige Werte oder unter ${typology.min_population} veröffentlichte Einwohner`)
        const focus = typology.profiles.find(profile => profile.id === activeType)
        if (focus) text(`Hervorgehoben · ${focus.label}`)
      } else if (mode === 'bivariate') {
        text(`Y ↑ ${y.label} (${y.unit})`)
        const xLabels = rangeLabels(bivariateBreaks(x))
        const yLabels = rangeLabels(bivariateBreaks(y))
        const labelWidth = 100
        const cellWidth = 126
        context.font = '14px system-ui'
        for (const col of bivariateColumns) {
          if (draw) context.fillText(xLabels[col], margin + labelWidth + col * cellWidth + 8, cursor + 15)
        }
        cursor += 21
        for (const row of bivariateRows) {
          context.fillStyle = '#d9e3db'
          if (draw) context.fillText(yLabels[row], margin, cursor + 17)
          for (const col of bivariateColumns) {
            swatch(pairColor(col, row), margin + labelWidth + col * cellWidth, cursor, cellWidth - 3, 21)
          }
          cursor += 24
        }
        text(`X → ${x.label} (${x.unit})`)
        swatch(noValueColor, margin, cursor + 4, 13, 13)
        if (draw) {
          context.fillStyle = '#d9e3db'
          context.fillText('Mindestens ein Wert fehlt oder ist uneindeutig', margin + 21, cursor + 15)
        }
        cursor += 21
      } else {
        const change = historical && history.layer === 'change' ? changeScale(historical) : undefined
        const { palette, breaks } = change ?? x
        const count = change ? historical?.paired_count :
          historical && history.layer === '2011' ? historical.historical_count : x.numeric_count
        text(change ? `2022 minus 2011 · ${x.unit} je Zelle` : `Farbe · ${x.label} (${x.unit})`)
        if (count === 0) text('Für diese Ebene liegen im Stadtgebiet keine Zahlenwerte vor.')
        else {
          const columns = Math.min(115, (width - 2 * margin) / palette.length)
          const ranges = change?.labels ?? rangeLabels(breaks)
          for (const [index, color] of palette.entries()) {
            const left = margin + index * columns
            swatch(color, left, cursor + 3, columns - 3, 12)
            context.font = '13px system-ui'
            context.fillStyle = '#d9e3db'
            if (draw) context.fillText(ranges[index], left, cursor + 32)
          }
          cursor += 39
        }
        text(change ? 'Grau · kein Vergleichswert für die Zelle' : 'Grau · ohne eindeutigen Zahlenwert')
        if (mode === '3d') text(`Säulenhöhe · ${metersPerPerson} m je veröffentlichter Person. Bei 0 oder ohne Einwohnerwert erscheint keine Säule.`)
      }

      cursor += 7
      text('Quellen und Datenstand', 16, true, '#f2f6ec')
      if (typology) {
        const entries = typology.features.map(id => catalog.indicators[id])
        text(`Zensusstichtag ${date(typology.reference_date)} · ${entries[0].attribution} · ${entries[0].license}`, 13)
        entries.forEach(entry => text(`${entry.label} · Veröffentlichung ${entry.release ?? 'laut Quellenkatalog'}`, 13))
        text(`Modellierte Rastertypen · K-Means, k=${typology.validation.selected.k}`, 13)
      } else if (historical) {
        const before = historical.historical
        text(`Zensusstichtage ${date(before.reference_date)} und ${date(x.reference_date)}`, 13)
        text(`${before.attribution} · ${before.title} · Veröffentlichung ${before.release} · ${before.license}`, 13)
        text(`${x.attribution} · ${x.title ?? x.label} · Veröffentlichung ${x.release ?? 'laut Quellenkatalog'} · ${x.license}`, 13)
        text('Gleiche Rasterzellen · 2011 mit SAFE, 2022 mit Cell-Key. Kleine Differenzen können methodisch bedingt sein.', 13)
      } else {
        const indicators = [...new Set([indicator, ...(mode === 'bivariate' ? [secondary] : []),
          ...(mode === '3d' ? [heightIndicator] : [])])].map(id => catalog.indicators[id])
        text(`Zensusstichtag ${[...new Set(indicators.map(entry => date(entry.reference_date)))].join(' · ')} · ${x.attribution} · ${x.license}`, 13)
        for (const entry of indicators) if (entry.release) text(`${entry.label} · Veröffentlichung ${entry.release}`, 13)
      }
      text(`Stadtgrenze · ${source(catalog.boundary)}`, 13)
      if (areas.level && catalog.spatial) {
        const areaSource = catalog.spatial.areas[areas.level]
        const selected = [areas.primary, areas.comparison].map(id =>
          spatial?.profiles.find(profile => profile.area_id === id)).filter(profile => profile !== undefined)
        text(`${areaSource.label} · ${source(areaSource)}`, 13)
        if (selected.length) text(selected.map((profile, index) =>
          `${index === 0 ? 'Profilgebiet (gelb)' : 'Vergleichsgebiet (blau)'} · ${profile.name} (${profile.code})`).join(' | '), 13)
      }
      if (osm.length && catalog.spatial) {
        const entry = catalog.spatial.osm
        text(`${osm.map(id => osmLabels[id]).join(', ')} · ${entry.attribution} · Datenstand ${date(entry.snapshot)} · ${entry.license}`, 13)
      }
      text(basemapReady
        ? 'Grundkarte · OpenFreeMap · © OpenMapTiles · © OpenStreetMap-Mitwirkende (ODbL) · Online-Kartendienst'
        : 'Online-Grundkarte war beim Export nicht verfügbar.', 13)
      return cursor + margin
    },
  }
}

function composeMap(frame: HTMLCanvasElement, options: ExportOptions) {
  if (!frame.width || !frame.height) throw new Error('Der Kartenausschnitt ist leer.')
  const width = Math.min(1600, Math.max(720, frame.clientWidth))
  const mapHeight = Math.round(frame.height / frame.width * width)
  const scale = Math.min(2, Math.max(1, frame.width / width))
  const image = document.createElement('canvas')
  const context = image.getContext('2d')
  if (!context) throw new Error('PNG-Export ist in diesem Browser nicht verfügbar.')

  // The drawing functions also provide the layout height before the output canvas is resized.
  const measurement = exportLayout(context, width, options, false)
  const header = measurement.header()
  const height = measurement.footer(header + mapHeight)
  image.width = Math.ceil(width * scale)
  image.height = Math.ceil(height * scale)
  context.scale(scale, scale)
  context.fillStyle = '#18221e'
  context.fillRect(0, 0, width, height)
  const layout = exportLayout(context, width, options, true)
  layout.header()
  context.drawImage(frame, 0, header, width, mapHeight)
  layout.footer(header + mapHeight)
  return image
}

export async function saveMapPng(map: Map, getOptions: () => ExportOptions) {
  if (!map.loaded() || !map.areTilesLoaded() || map.isMoving()) await waitForFrame(map, 'idle', () => undefined)
  const { image, options } = await waitForFrame(map, 'render', () => {
    const options = getOptions()
    return { image: composeMap(map.getCanvas(), options), options }
  })
  const blob = await new Promise<Blob | null>(resolve => image.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Die PNG-Datei konnte nicht erstellt werden.')
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const { data, mode, indicator, secondary, history } = options
  const pair = mode === 'bivariate' ? `-${secondary}` : ''
  const layer = mode === 'typology' ? '2022' : mode === 'history' ? `${history.indicator}-${history.layer}` : `${indicator}${pair}`
  link.download = `atlas-${data.catalog.region.ags}-${mode}-${layer}.png`
  link.href = url
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
