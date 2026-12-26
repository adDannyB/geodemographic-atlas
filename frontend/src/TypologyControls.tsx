import { date, number, statusLabels, type Atlas, type Cell, type Indicator, type TypeProfile, type Typology } from './data'
import { X } from 'lucide-react'

const percent = new Intl.NumberFormat('de-DE', { style: 'percent', maximumFractionDigits: 1 })
const score = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 3, maximumFractionDigits: 3 })
const metric = (value: number, entry: Indicator) => new Intl.NumberFormat('de-DE', {
  maximumFractionDigits: Math.max(entry.precision, 1),
}).format(value)

export function TypologyLegend({ data, total, active, onChange }: {
  data: Typology; total: number; active: string | null; onChange: (id: string | null) => void
}) {
  const { validation } = data
  return <section className="typology-legend" aria-label="Legende der Gebietstypen">
    <div className="section-title"><h2>Gebietstypen</h2><span>{date(data.reference_date)}</span></div>
    <p className="history-note">{number.format(data.classified_cells)} von {number.format(total)} Zellen typisiert</p>
    <div className="type-options">
      {data.profiles.map(type => <button key={type.id} type="button" className="type-option"
        aria-pressed={type.id === active} onClick={() => onChange(type.id === active ? null : type.id)}>
        <i style={{ backgroundColor: type.color }} />
        <span>{type.label}</span><small>{number.format(type.cells)}</small>
      </button>)}
    </div>
    <p className="missing"><i /> Ohne Typ · {number.format(data.missing_cells)} ohne vollständige Werte,
      {' '}{number.format(data.small_cells)} unter {data.min_population} Personen</p>
    <details className="typology-method">
      <summary>Modell und Validierung</summary>
      <p className="history-note">K-Means über vier standardisierte Zensusmerkmale. Silhouette {score.format(validation.selected.silhouette)}.
        Die Typen beschreiben Rasterzellen.</p>
      <p className="history-note">Räumliche Stabilität: ARI-Median {score.format(validation.selected.median_spatial_ari)}
        {' '}über {validation.spatial_repeats} Holdouts in {number.format(validation.block_size_m)}-m-Blöcken.</p>
      {validation.clean_ari !== null && <p className="history-note">Sensitivität ohne unsichere Zensuswerte:
        {' '}ARI {score.format(validation.clean_ari)} auf {number.format(validation.clean_cells)} Zellen.</p>}
      <table className="type-metrics">
        <thead><tr><th scope="col">Typen</th><th scope="col">Silhouette</th><th scope="col">Räumlicher ARI</th></tr></thead>
        <tbody>{validation.candidates.map(item => <tr key={item.k}>
          <th scope="row">{item.k}{item.k === validation.selected.k ? ' · gewählt' : ''}</th>
          <td>{score.format(item.silhouette)}</td><td>{score.format(item.median_spatial_ari)}</td>
        </tr>)}</tbody>
      </table>
    </details>
  </section>
}

function TypeMetrics({ type, cell, catalog }: { type?: TypeProfile; cell: Cell | null; catalog: Atlas }) {
  const data = catalog.typology!
  return <table className="type-metrics">
    <thead><tr><th scope="col">Merkmal</th>{cell && <th scope="col">Zelle</th>}
      {type && <th scope="col">Typmedian</th>}<th scope="col">Rastermedian¹</th></tr></thead>
    <tbody>{data.features.map(id => {
      const entry = catalog.indicators[id]
      const raw = cell?.[id]
      const status = String(cell?.[id + '_status'] ?? (typeof raw === 'number' ? 'valid' : 'missing'))
      return <tr key={id}><th scope="row">{entry.label}<small>{entry.unit}</small></th>
        {cell && <td>{typeof raw === 'number' ? metric(raw, entry) : '–'}
          {statusLabels[status] && <small>{statusLabels[status]}</small>}</td>}
        {type && <td>{metric(type.median[id], entry)}</td>}
        <td>{metric(data.median[id], entry)}</td>
      </tr>
    })}</tbody>
  </table>
}

export function TypologyDetails({ catalog, cell, active, onClear }: {
  catalog: Atlas; cell: Cell | null; active: string | null; onClear: () => void
}) {
  const data = catalog.typology!
  const type = data.profiles.find(item => item.id === (cell ? cell.typology_id : active))
  return <section className="details typology-details" aria-label="Typologieprofil" aria-live="polite">
    <div className="section-title"><h2>{cell ? 'Zelldetails' : 'Typenprofil'}</h2>
      {cell && <button className="clear icon-button" onClick={onClear} aria-label="Zellauswahl schließen"><X size={16} /></button>}
    </div>
    {cell && <code>{cell.grid_id}</code>}
    {type && <><p className="type-title" style={{ color: type.color }}>{type.label}</p>
      <p className="history-note">{number.format(type.cells)} Zellen · {percent.format(type.uncertain_cells / type.cells)}
        {' '}mit mindestens einem statistisch unsicheren Wert</p></>}
    {cell && !type && <p className="history-note">{cell.typology_status === 'below_threshold'
      ? `Ohne Typ · Unter ${data.min_population} veröffentlichte Einwohner`
      : 'Ohne Typ · Mindestens ein benötigter Zahlenwert fehlt.'}</p>}
    {(cell || type) ? <>
      <TypeMetrics catalog={catalog} type={type} cell={cell} />
      <p className="history-note">¹ Median aller typisierten Rasterzellen.</p>
    </> : <p className="history-note">Wähle einen Typ oder klicke eine Zelle auf der Karte.</p>}
  </section>
}
