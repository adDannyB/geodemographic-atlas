import { Popup, type Map, type MapGeoJSONFeature, type LngLat } from 'maplibre-gl'
import type { AreaSelection } from './AreaExplorer'
import { atlasUrl, osmLabels, type Areas, type OsmLayer } from './data'

export const areaFill = 'atlas-area-fill'
const areaBorders = 'atlas-area-borders'
const primaryBorder = 'atlas-area-primary'
const comparisonBorder = 'atlas-area-comparison'
const osmLayers = Object.keys(osmLabels) as OsmLayer[]
export const osmLayerId = (name: OsmLayer) => 'atlas-osm-' + name

export function addAreaLayers(map: Map, areas: Areas) {
  map.addSource('atlas-areas', { type: 'geojson', data: areas, tolerance: 0 })
  const common = { source: 'atlas-areas' } as const
  map.addLayer({ ...common, id: areaFill, type: 'fill',
    paint: { 'fill-color': '#95baec', 'fill-opacity': .07 } })
  map.addLayer({ ...common, id: areaBorders, type: 'line',
    paint: { 'line-color': '#a1c6f7', 'line-width': 1.25, 'line-opacity': .95 } })
  map.addLayer({ ...common, id: primaryBorder, type: 'line',
    paint: { 'line-color': '#ffd178', 'line-width': 3 } })
  map.addLayer({ ...common, id: comparisonBorder, type: 'line',
    paint: { 'line-color': '#77e1f4', 'line-width': 3, 'line-dasharray': [3, 1] } })
}

export function updateSpatialLayers(map: Map, areas: AreaSelection, enabled: OsmLayer[]) {
  if (!map.getLayer(areaFill)) return
  const areaDisplay = areas.level ? 'visible' : 'none'
  for (const id of [areaFill, areaBorders, primaryBorder, comparisonBorder]) {
    map.setLayoutProperty(id, 'visibility', areaDisplay)
  }
  for (const id of [areaFill, areaBorders]) map.setFilter(id, ['==', ['get', 'level'], areas.level])
  map.setFilter(primaryBorder, ['==', ['get', 'area_id'], areas.primary])
  map.setFilter(comparisonBorder, ['==', ['get', 'area_id'], areas.comparison])

  for (const name of osmLayers) {
    const id = osmLayerId(name)
    if (!map.getLayer(id) && enabled.includes(name)) {
      map.addSource(id, { type: 'geojson', data: atlasUrl(`${name}.geojson`),
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap-Mitwirkende</a>' })
      if (name === 'poi') {
        map.addLayer({ id, source: id, type: 'circle', paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 2.4, 17, 5],
          'circle-color': '#ffd17c', 'circle-stroke-width': .65, 'circle-stroke-color': '#382a14',
        } })
      } else {
        map.addLayer({ id, source: id, type: 'fill', paint: {
          'fill-color': name === 'green' ? '#3dbf83' : '#f0d7b6',
          'fill-opacity': name === 'green' ? .35 : .65,
          'fill-outline-color': name === 'green' ? '#59cd94' : '#cbb499',
        } }, areaBorders)
      }
    }
    if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', enabled.includes(name) ? 'visible' : 'none')
  }
}

export function poiPopup(map: Map, feature: MapGeoJSONFeature, location: LngLat) {
  const box = document.createElement('div')
  const name = document.createElement('strong')
  name.textContent = feature.properties.name || feature.properties.category
  const category = document.createElement('div')
  category.textContent = `${feature.properties.category} · OpenStreetMap`
  box.append(name, category)
  return new Popup().setLngLat(location).setDOMContent(box).addTo(map)
}
