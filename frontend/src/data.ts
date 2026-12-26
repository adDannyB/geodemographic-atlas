import type { FeatureCollection, Polygon, MultiPolygon } from 'geojson'
import type { LngLatBoundsLike } from 'maplibre-gl'

export type Theme = 'dark' | 'light'
export type AreaLevel = 'neighborhoods' | 'districts'
export const osmLabels = { buildings: 'OSM-Gebäude', green: 'OSM-Grünflächen', poi: 'OSM-POIs' }
export type OsmLayer = keyof typeof osmLabels
export type Source = {
  attribution: string
  url: string
  license: string
  license_url: string
  metadata_url?: string
  retrieved_at?: string | null
}
export type Indicator = Source & {
  label: string
  title?: string
  topic?: string
  release?: string
  zero_marker?: boolean
  numeric_count?: number
  definition: string
  unit: string
  legend_unit?: string
  precision: number
  reference_date: string
  breaks: number[]
  palette: string[]
}
export type Cell = { grid_id: string; area_share: number } & Record<string, string | number | null>
export type TypeProfile = {
  id: string
  label: string
  color: string
  cells: number
  uncertain_cells: number
  median: Record<string, number>
}
type ModelCheck = {
  k: number
  silhouette: number
  median_spatial_ari: number
  min_spatial_ari: number
  min_share: number
  accepted: boolean
}
export type Typology = {
  reference_date: string
  features: string[]
  min_population: number
  classified_cells: number
  missing_cells: number
  small_cells: number
  median: Record<string, number>
  profiles: TypeProfile[]
  validation: {
    selected: ModelCheck
    candidates: ModelCheck[]
    spatial_repeats: number
    block_size_m: number
    blocks: number
    clean_cells: number
    clean_ari: number | null
    neighborhood: { pairs: number; same_type: number | null; random_expected: number }
  }
}
export type HistoryIndicator = {
  historical: Source & {
    title: string
    reference_date: string
    release: string
    positive_breaks: [number, number]
  }
  historical_count: number
  paired_count: number
}
export type CensusSummary = { value: number | null; published: number; uncertain: number }
export type AreaProfile = {
  area_id: string
  level: AreaLevel
  code: string
  name: string
  area_m2: number
  cells: number
  census: Record<string, CensusSummary>
  osm: { buildings_count: number; buildings_m2: number; green_m2: number; poi_count: number }
}
export type Areas = FeatureCollection<Polygon | MultiPolygon, Pick<AreaProfile, 'name' | 'area_id' | 'level' | 'code'>>
export type Atlas = {
  schema_version: number
  region: { name: string; ags: string }
  bounds: LngLatBoundsLike
  cell_count: number
  resolution_m: number
  indicators: Record<string, Indicator>
  boundary: Source
  basemaps: Record<Theme, string>
  history?: { indicators: Record<string, HistoryIndicator>; methodology_url: string }
  typology?: Typology
  spatial?: {
    areas: Record<AreaLevel, Source & { label: string }>
    osm: Source & { snapshot: string }
  }
}
export type MapData = {
  catalog: Atlas
  cells: FeatureCollection<Polygon, Cell>
  boundary: FeatureCollection<Polygon | MultiPolygon>
  spatial?: { areas: Areas; profiles: AreaProfile[] }
}

export const atlasUrl = (file: string) => import.meta.env.BASE_URL + 'atlas/' + file

async function read<T>(file: string): Promise<T> {
  const response = await fetch(atlasUrl(file))
  if (!response.ok || response.headers.get('content-type')?.includes('text/html')) {
    throw new Error('Datenexport fehlt. Bitte zuerst die Datenpipeline ausführen.')
  }
  return response.json()
}

export async function loadAtlas(): Promise<MapData> {
  const [catalog, cells, boundary] = await Promise.all([
    read<Atlas>('catalog.json'), read<MapData['cells']>('cells.geojson'),
    read<MapData['boundary']>('boundary.geojson'),
  ])
  if (![1, 2].includes(catalog.schema_version) || catalog.cell_count !== cells.features.length) {
    throw new Error('Der Datenexport ist inkonsistent. Bitte die Datenpipeline erneut ausführen.')
  }
  if (!catalog.spatial) return { catalog, cells, boundary }
  const [areas, profiles] = await Promise.all([read<Areas>('areas.geojson'), read<AreaProfile[]>('profiles.json')])
  return { catalog, cells, boundary, spatial: { areas, profiles } }
}

export const number = new Intl.NumberFormat('de-DE')
export const date = (value: string) => new Intl.DateTimeFormat('de-DE', {
  dateStyle: 'long', timeZone: 'UTC',
}).format(new Date(value))

export const statusLabels: Record<string, string> = {
  missing: 'Kein Wert veröffentlicht',
  suppressed: 'Geheim gehalten',
  uncertain: 'Statistisch unsicher',
  zero_or_perturbed: 'Genau null oder auf null geändert',
  uninhabited_or_suppressed: 'Unbewohnt oder geheim zu halten',
}
