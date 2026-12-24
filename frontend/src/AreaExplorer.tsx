import { number, type AreaLevel, type AreaProfile, type MapData } from './data'

export type AreaSelection = { level: AreaLevel | ''; primary: string; comparison: string }
export const noArea: AreaSelection = { level: '', primary: '', comparison: '' }

type Props = {
  data: MapData
  value: AreaSelection
  onChange: (value: AreaSelection) => void
}

const detailNumber = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 })
const format = (value: number | null, unit: string) => value === null ? '—' :
  `${detailNumber.format(value)}${unit ? ` ${unit}` : ''}`

const censusRows = [
  ['population', 'Einwohner im Raster', ''],
  ['households_total', 'Privathaushalte im Raster', ''],
  ['families_total', 'Kernfamilien im Raster', ''],
  ['average_age', 'Median Rasteralter', 'Jahre'],
  ['net_rent', 'Median Rastermiete', '€/m²'],
  ['ownership_rate', 'Median Raster-Eigentümerquote', '%'],
  ['vacancy_rate', 'Median Raster-Leerstand', '%'],
  ['dwelling_area', 'Median Raster-Wohnfläche', 'm²'],
] as const

const osmRows: Array<[string, (profile: AreaProfile) => string]> = [
  ['Gebäudeobjekte', profile => number.format(profile.osm.buildings_count)],
  ['Gebäudegrundfläche', profile => format(profile.osm.buildings_m2 / 10_000, 'ha')],
  ['Kartierte Grünfläche', profile => format(profile.osm.green_m2 / profile.area_m2 * 100, '%')],
  ['Kartierte POIs', profile => number.format(profile.osm.poi_count)],
  ['Kartierte POIs je km²', profile => format(profile.osm.poi_count * 1_000_000 / profile.area_m2, '')],
]

function areaName(area: AreaProfile) {
  return area.level === 'districts' ? `${area.name} · ${area.code}` : area.name
}

function ProfileTable({ profiles }: { profiles: AreaProfile[] }) {
  return <section className="area-profile" aria-label="Gebietsprofil">
    <h2>{profiles.length > 1 ? 'Gebietsvergleich' : 'Gebietsprofil'}</h2>
    <table>
      <thead><tr><th scope="col">Kennzahl</th>{profiles.map((profile, index) =>
        <th scope="col" key={profile.area_id}><span className={index === 0 ? 'primary-area' : 'comparison-area'}>{areaName(profile)}</span></th>)}</tr></thead>
      <tbody>
        <tr><th scope="row">Gebietsfläche</th>{profiles.map(profile =>
          <td key={profile.area_id}>{format(profile.area_m2 / 1_000_000, 'km²')}</td>)}</tr>
        <tr className="profile-group"><th scope="colgroup" colSpan={1 + profiles.length}>Zensus 2022</th></tr>
        {censusRows.map(([id, label, unit]) => <tr key={id}><th scope="row">{label}</th>
          {profiles.map(profile => {
            const metric = profile.census[id]
            return <td key={profile.area_id}>
              {format(metric.value, unit)}
              <small>{number.format(metric.published)}/{number.format(profile.cells)} Zellen{metric.uncertain > 0 &&
                ` · ${number.format(metric.uncertain)} unsicher`}</small>
            </td>
          })}</tr>)}
        <tr className="profile-group"><th scope="colgroup" colSpan={1 + profiles.length}>OpenStreetMap</th></tr>
        {osmRows.map(([label, render]) => <tr key={label}><th scope="row">{label}</th>{profiles.map(profile =>
          <td key={profile.area_id}>{render(profile)}</td>)}</tr>)}
      </tbody>
    </table>
    <p className="profile-note">Zellen werden nach ihrem Mittelpunkt zugeordnet. Summen berücksichtigen veröffentlichte Rasterwerte. Mediane beschreiben die verfügbaren Zellwerte. Die Zähler zeigen die jeweilige Abdeckung. Kartierte OSM-Objekte können unvollständig sein.</p>
  </section>
}

export function AreaExplorer({ data, value, onChange }: Props) {
  const sources = data.catalog.spatial?.areas
  if (!data.spatial || !sources) return null
  const options = data.spatial.profiles.filter(profile => profile.level === value.level)
    .sort((a, b) => a.name.localeCompare(b.name, 'de') || a.code.localeCompare(b.code))
  const primary = options.find(area => area.area_id === value.primary)
  const comparison = options.find(area => area.area_id === value.comparison)
  const option = (area: AreaProfile) => <option key={area.area_id} value={area.area_id}>{areaName(area)}</option>

  return <>
    <section className="area-controls" aria-label="Gebietsauswahl">
      <h2>Gebiete</h2>
      <label htmlFor="area-level">Gebietsebene</label>
      <select id="area-level" className="indicator-select" value={value.level}
        onChange={event => onChange({ ...noArea, level: event.target.value as AreaSelection['level'] })}>
        <option value="">Rasterzellen</option>
        {Object.entries(sources).map(([id, source]) => <option key={id} value={id}>{source.label}</option>)}
      </select>
      {value.level && <>
        <label htmlFor="area-primary">Profilgebiet</label>
        <select id="area-primary" className="indicator-select" value={value.primary}
          onChange={event => onChange({ ...value, primary: event.target.value,
            comparison: value.comparison === event.target.value ? '' : value.comparison })}>
          <option value="">Gebiet auswählen</option>
          {options.map(option)}
        </select>
        <label htmlFor="area-comparison">Vergleichsgebiet</label>
        <select id="area-comparison" className="indicator-select" value={value.comparison} disabled={!primary}
          onChange={event => onChange({ ...value, comparison: event.target.value })}>
          <option value="">Kein Vergleich</option>
          {options.filter(area => area.area_id !== value.primary).map(option)}
        </select>
      </>}
    </section>
    {primary && <ProfileTable profiles={comparison ? [primary, comparison] : [primary]} />}
  </>
}
