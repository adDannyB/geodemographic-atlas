import { useEffect, useRef, useState } from 'react'
import { Map, NavigationControl, ScaleControl, setWorkerUrl, type ExpressionSpecification, type Popup } from 'maplibre-gl'
import { Download, LocateFixed } from 'lucide-react'
import type { Cell, MapData, OsmLayer, Theme } from './data'
import type { AreaSelection } from './AreaExplorer'
import { addAreaLayers, areaFill, osmLayerId, poiPopup, updateSpatialLayers } from './spatialLayers'
import { bivariateColor, changeScale, extrusionHeight, heightIndicator, historyProperty, noValue, singleColor, typologyColor, type ViewMode } from './visualization'
import type { HistorySelection } from './HistoryControls'
import { saveMapPng } from './mapExport'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'

setWorkerUrl(workerUrl)

type Props = {
  data: MapData
  indicator: string
  secondary: string
  mode: ViewMode
  history: HistorySelection
  activeType: string | null
  opacity: number
  grid: boolean
  theme: Theme
  selected: Cell | null
  onSelect: (cell: Cell | null) => void
  areas: AreaSelection
  osm: OsmLayer[]
  onAreaSelect: (id: string) => void
}

const perspective = { pitch: 52, bearing: -24 }

const fit = (map: Map, bounds: MapData['catalog']['bounds']) => {
  map.fitBounds(bounds, { padding: map.getContainer().clientWidth < 560 ? 34 : 65, duration: 0 })
}

function basemapSources(map: Map) {
  return Object.entries(map.getStyle().sources).filter(([, source]) => source.type === 'vector')
}

function hasBasemap(map: Map) {
  return basemapSources(map).some(([id]) => ['transportation', 'water', 'building'].some(layer =>
    map.querySourceFeatures(id, { sourceLayer: layer }).length))
}

function updateLayers(map: Map, options: Props) {
  if (!map.getLayer('atlas-fill')) return
  const { indicator, secondary, mode, history, opacity, grid, theme, selected, activeType } = options
  const catalog = options.data.catalog
  const indicators = catalog.indicators
  const typology = mode === 'typology' ? catalog.typology : undefined
  const property = typology ? 'typology_id' : mode === 'history' ? historyProperty(history.indicator, history.layer) : indicator
  const visual = mode === 'history' ? indicators[history.indicator] : indicators[indicator]
  const historyScale = mode === 'history' && history.layer === 'change'
    ? changeScale(catalog.history!.indicators[history.indicator]) : visual
  const colors = typology ? typologyColor(typology) : mode === 'bivariate' ? bivariateColor(indicator, secondary, indicators) :
    singleColor(property, historyScale)
  const noColor: ExpressionSpecification = mode === 'bivariate'
    ? ['any', noValue(indicator), noValue(secondary)] : noValue(property)
  map.setPaintProperty('atlas-fill', 'fill-color', colors)
  const reduced: ExpressionSpecification = typology && activeType
    ? ['!=', ['get', 'typology_id'], activeType] : noColor
  map.setPaintProperty('atlas-fill', 'fill-opacity', [
    'case', reduced, opacity * (mode === 'flat' || mode === '3d' ? .12 : .2), opacity,
  ])
  map.setLayoutProperty('atlas-extrusion', 'visibility', mode === '3d' ? 'visible' : 'none')
  if (mode === '3d') {
    map.setPaintProperty('atlas-extrusion', 'fill-extrusion-color', colors)
    map.setPaintProperty('atlas-extrusion', 'fill-extrusion-opacity', opacity)
  }
  map.setPaintProperty('atlas-grid', 'line-color', theme === 'dark' ? '#b9cbb8' : '#364944')
  map.setPaintProperty('atlas-boundary', 'line-color', theme === 'dark' ? '#d2ded2' : '#364944')
  map.setPaintProperty('atlas-focus', 'line-color', theme === 'dark' ? '#fff' : '#212d25')
  map.setLayoutProperty('atlas-grid', 'visibility', grid ? 'visible' : 'none')
  map.setFilter('atlas-focus', ['==', ['get', 'grid_id'], options.areas.level ? '' : selected?.grid_id ?? ''])
  updateSpatialLayers(map, options.areas, options.osm)
}

export function MapView(props: Props) {
  const host = useRef<HTMLDivElement>(null)
  const mapRef = useRef<Map | null>(null)
  const popup = useRef<Popup | null>(null)
  const latest = useRef(props)
  const [warning, setWarning] = useState('')
  const [ready, setReady] = useState(false)
  const [basemapReady, setBasemapReady] = useState(false)
  const [camera, setCamera] = useState({ pitch: 0, bearing: 0 })
  const [exporting, setExporting] = useState(false)
  const [exportFeedback, setExportFeedback] = useState('')
  latest.current = props
  const { data, theme } = props

  useEffect(() => {
    let map: Map
    try {
      map = new Map({
        container: host.current!,
        style: { version: 8, sources: {}, layers: [] },
        bounds: data.catalog.bounds,
        fitBoundsOptions: { padding: 48 },
        maxPitch: 60,
        dragRotate: false,
        touchPitch: false,
        maxZoom: 19,
        attributionControl: { compact: false },
        locale: {
          'Map.Title': 'Karte',
          'NavigationControl.ZoomIn': 'Vergrößern',
          'NavigationControl.ZoomOut': 'Verkleinern',
        },
      })
    } catch {
      setWarning('Die Karte benötigt einen Browser mit WebGL.')
      return
    }
    mapRef.current = map
    const reportCamera = () => setCamera({ pitch: Math.round(map.getPitch()), bearing: Math.round(map.getBearing()) })
    map.on('pitch', reportCamera)
    map.on('rotate', reportCamera)
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right')
    map.addControl(new ScaleControl({ unit: 'metric' }), 'bottom-left')
    const cellById = new globalThis.Map(data.cells.features.map(feature =>
      [feature.properties.grid_id, feature.properties]))
    map.on('click', (event) => {
      if (!map.getLayer('atlas-fill')) return
      const options = latest.current
      popup.current?.remove()
      const poiId = osmLayerId('poi')
      if (options.osm.includes('poi') && map.getLayer(poiId)) {
        const [poi] = map.queryRenderedFeatures(event.point, { layers: [poiId] })
        if (poi) {
          popup.current = poiPopup(map, poi, event.lngLat)
          return
        }
      }
      if (options.areas.level && map.getLayer(areaFill)) {
        const [area] = map.queryRenderedFeatures(event.point, { layers: [areaFill] })
        if (area) options.onAreaSelect(String(area.properties.area_id))
        return
      }
      const [column] = options.mode === '3d' ? map.queryRenderedFeatures(event.point, { layers: ['atlas-extrusion'] }) : []
      const hit = column ?? map.queryRenderedFeatures(event.point, { layers: ['atlas-fill'] })[0]
      latest.current.onSelect(hit ? cellById.get(String(hit.properties.grid_id)) ?? null : null)
    })
    map.on('mousemove', (event) => {
      const options = latest.current
      const targets = [options.areas.level ? areaFill : 'atlas-fill']
      if (!options.areas.level && options.mode === '3d') targets.push('atlas-extrusion')
      if (options.osm.includes('poi')) targets.push(osmLayerId('poi'))
      const layers = targets.filter(id => map.getLayer(id))
      const hit = layers.length && map.queryRenderedFeatures(event.point, { layers }).length
      map.getCanvas().style.cursor = hit ? 'crosshair' : ''
    })
    const resize = new ResizeObserver(() => map.resize())
    resize.observe(host.current!)
    return () => {
      resize.disconnect()
      popup.current?.remove()
      map.remove()
      mapRef.current = null
    }
  }, [data])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const abort = new AbortController()
    setReady(false)
    setBasemapReady(false)
    setWarning('')
    const addLayers = () => {
      const labels = map.getStyle().layers.find(layer => layer.type === 'symbol')?.id
      map.addSource('atlas-cells', { type: 'geojson', data: data.cells, tolerance: 0 })
      map.addSource('atlas-boundary', { type: 'geojson', data: data.boundary })
      map.addLayer({ id: 'atlas-fill', type: 'fill', source: 'atlas-cells',
        paint: { 'fill-antialias': false } }, labels)
      map.addLayer({ id: 'atlas-extrusion', type: 'fill-extrusion', source: 'atlas-cells',
        filter: ['>', ['number', ['get', heightIndicator], 0], 0],
        layout: { visibility: 'none' },
        paint: { 'fill-extrusion-height': extrusionHeight, 'fill-extrusion-vertical-gradient': false } }, labels)
      map.addLayer({ id: 'atlas-grid', type: 'line', source: 'atlas-cells',
        paint: { 'line-width': .55, 'line-opacity': .32 } }, labels)
      map.addLayer({ id: 'atlas-boundary', type: 'line', source: 'atlas-boundary',
        paint: { 'line-width': 1.15, 'line-opacity': .85, 'line-dasharray': [3, 2] } }, labels)
      map.addLayer({ id: 'atlas-focus', type: 'line', source: 'atlas-cells',
        paint: { 'line-width': 2.6 } })
      if (data.spatial) addAreaLayers(map, data.spatial.areas)
      updateLayers(map, latest.current)
      setReady(true)
      map.once('idle', markBasemap)
    }
    const markBasemap = () => {
      const rendered = hasBasemap(map)
      setBasemapReady(rendered)
      if (basemapSources(map).length && !rendered) setWarning('Die Grundkartendaten konnten nicht geladen werden.')
    }
    fetch(data.catalog.basemaps[theme], { signal: AbortSignal.any([abort.signal, AbortSignal.timeout(12000)]) })
      .then(response => {
        if (!response.ok) throw new Error(String(response.status))
        return response.json()
      })
      .then(style => {
        if (abort.signal.aborted) return
        map.once('style.load', addLayers)
        map.setStyle(style, { diff: false })
      })
      .catch(() => {
        if (abort.signal.aborted) return
        setWarning('Die Online-Grundkarte ist gerade nicht verfügbar.')
        map.off('style.load', addLayers)
        map.once('style.load', addLayers)
        map.setStyle({ version: 8, sources: {}, layers: [{
          id: 'background', type: 'background',
          paint: { 'background-color': theme === 'dark' ? '#212820' : '#efefe7' },
        }] }, { diff: false })
      })
    return () => {
      abort.abort()
      map.off('style.load', addLayers)
      map.off('idle', markBasemap)
    }
  }, [data, theme])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (props.mode === '3d') {
      map.dragRotate.enable()
      map.touchPitch.enable()
      map.touchZoomRotate.enableRotation()
      map.keyboard.enableRotation()
      map.easeTo({ ...perspective, duration: 300 })
    } else {
      map.dragRotate.disable()
      map.touchPitch.disable()
      map.touchZoomRotate.disableRotation()
      map.keyboard.disableRotation()
      if (map.getPitch() || map.getBearing()) map.easeTo({ pitch: 0, bearing: 0, duration: 300 })
    }
  }, [props.mode])

  useEffect(() => {
    if (!props.osm.includes('poi')) popup.current?.remove()
    if (mapRef.current) updateLayers(mapRef.current, props)
  }, [props])

  async function exportMap() {
    const map = mapRef.current
    if (!map) return
    setExporting(true)
    setExportFeedback('')
    try {
      await saveMapPng(map, () => ({ ...latest.current, basemapReady: hasBasemap(map) }))
      setExportFeedback('PNG erstellt.')
    } catch (error) {
      setExportFeedback(error instanceof Error ? error.message : 'PNG-Export konnte nicht erstellt werden.')
    } finally {
      setExporting(false)
    }
  }

  return <section className="map-panel" aria-label="Interaktive Karte" data-ready={ready}
    data-basemap-ready={basemapReady} data-theme={theme} data-mode={props.mode}>
    <div className="map-host" ref={host} />
    <div className="map-key"><span /> Stadtgrenze
      {props.areas.level && <b>· {data.catalog.spatial?.areas[props.areas.level].label}</b>}
    </div>
    <button className="fit-button icon-button" type="button" aria-label="Stadtgebiet einpassen"
      onClick={() => {
        const map = mapRef.current
        if (!map) return
        if (props.mode === '3d') {
          map.jumpTo({ pitch: 0, bearing: 0 })
          fit(map, data.catalog.bounds)
          map.jumpTo(perspective)
        } else fit(map, data.catalog.bounds)
      }}>
      <LocateFixed size={19} />
    </button>
    {props.mode === '3d' && <div className="camera-controls" role="group" aria-label="3D-Kamera">
      <label>Neigung <span>{camera.pitch}°</span>
        <input type="range" min="0" max="60" value={camera.pitch} aria-label="Kameraneigung"
          aria-valuetext={`${camera.pitch} Grad`} onChange={event => mapRef.current?.setPitch(Number(event.target.value))} />
      </label>
      <label>Drehung <span>{camera.bearing}°</span>
        <input type="range" min="-180" max="180" value={camera.bearing} aria-label="Kameradrehung"
          aria-valuetext={`${camera.bearing} Grad`} onChange={event => mapRef.current?.setBearing(Number(event.target.value))} />
      </label>
    </div>}
    <div className="map-export">
      {exportFeedback && <p role="status">{exportFeedback}</p>}
      <button className="icon-button" disabled={!ready || exporting} aria-label="Karte als PNG exportieren"
        onClick={exportMap}><Download size={15} />{exporting ? 'Export läuft …' : 'PNG exportieren'}</button>
    </div>
    <div className="map-feedback" role="status">{warning || (!ready && 'Karte wird geladen …')}</div>
  </section>
}
