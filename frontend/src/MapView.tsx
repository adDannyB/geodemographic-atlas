import { useEffect, useRef, useState } from 'react'
import { Map, NavigationControl, ScaleControl, setWorkerUrl, type ExpressionSpecification, type Popup } from 'maplibre-gl'
import { LocateFixed } from 'lucide-react'
import type { Cell, MapData, OsmLayer, Theme } from './data'
import type { AreaSelection } from './AreaExplorer'
import { addAreaLayers, areaFill, osmLayerId, poiPopup, updateSpatialLayers } from './spatialLayers'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'

setWorkerUrl(workerUrl)

type Props = {
  data: MapData
  indicator: string
  opacity: number
  grid: boolean
  theme: Theme
  selected: Cell | null
  onSelect: (cell: Cell | null) => void
  areas: AreaSelection
  osm: OsmLayer[]
  onAreaSelect: (id: string) => void
}

const fit = (map: Map, bounds: MapData['catalog']['bounds']) => {
  map.fitBounds(bounds, { padding: map.getContainer().clientWidth < 560 ? 34 : 65, duration: 0 })
}

function updateLayers(map: Map, options: Props) {
  if (!map.getLayer('atlas-fill')) return
  const { indicator, opacity, grid, theme, selected } = options
  const { palette, breaks } = options.data.catalog.indicators[indicator]
  const steps = breaks.flatMap((threshold, index) => [threshold, palette[index + 1]])
  const colors = ['case', ['==', ['get', indicator], null], '#8f9990',
    ['step', ['number', ['get', indicator], 0], palette[0], ...steps]] as ExpressionSpecification
  map.setPaintProperty('atlas-fill', 'fill-color', colors)
  map.setPaintProperty('atlas-fill', 'fill-opacity', [
    'case', ['==', ['get', indicator], null], opacity * .12, opacity,
  ])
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
        maxPitch: 0,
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
      const [hit] = map.queryRenderedFeatures(event.point, { layers: ['atlas-fill'] })
      latest.current.onSelect(hit ? cellById.get(String(hit.properties.grid_id)) ?? null : null)
    })
    map.on('mousemove', (event) => {
      const options = latest.current
      const targets = [options.areas.level ? areaFill : 'atlas-fill']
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
      const sources = Object.entries(map.getStyle().sources).filter(([, source]) => source.type === 'vector')
      const rendered = sources.some(([id, source]) => source.type === 'vector' &&
        ['transportation', 'water', 'building'].some(layer =>
          map.querySourceFeatures(id, { sourceLayer: layer }).length))
      setBasemapReady(rendered)
      if (sources.length && !rendered) setWarning('Die Grundkartendaten konnten nicht geladen werden.')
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
    if (!props.osm.includes('poi')) popup.current?.remove()
    if (mapRef.current) updateLayers(mapRef.current, props)
  }, [props])

  return <section className="map-panel" aria-label="Interaktive Karte" data-ready={ready}
    data-basemap-ready={basemapReady} data-theme={theme}>
    <div className="map-host" ref={host} />
    <div className="map-key"><span /> Stadtgrenze
      {props.areas.level && <b>· {data.catalog.spatial?.areas[props.areas.level].label}</b>}
    </div>
    <button className="fit-button icon-button" type="button" aria-label="Stadtgebiet einpassen"
      onClick={() => mapRef.current && fit(mapRef.current, data.catalog.bounds)}>
      <LocateFixed size={19} />
    </button>
    <div className="map-feedback" role="status">{warning || (!ready && 'Karte wird geladen …')}</div>
  </section>
}
