import { date, number, statusLabels, type Atlas, type Cell } from './data'
import { X } from 'lucide-react'
import { changeScale, historyLabels, historyProperty, signedNumber, type HistoryLayer } from './visualization'

export type HistorySelection = { indicator: string; layer: HistoryLayer }

type Props = {
  catalog: Atlas
  value: HistorySelection
}

export function HistoryControls({ catalog, value, onChange }: Props & { onChange: (value: HistorySelection) => void }) {
  const history = catalog.history!
  const info = history.indicators[value.indicator]
  const current = catalog.indicators[value.indicator]
  const count = value.layer === 'change' ? info.paired_count :
    value.layer === '2011' ? info.historical_count : current.numeric_count

  return <section className="history-controls" aria-label="Zensus-Zeitvergleich">
    <h2>2011 → 2022</h2>
    <label className="axis-picker">Vergleichsmerkmal
      <select className="indicator-select" value={value.indicator}
        onChange={event => onChange({ ...value, indicator: event.target.value })}>
        {Object.keys(history.indicators).map(id => <option key={id} value={id}>{catalog.indicators[id].label}</option>)}
      </select>
    </label>
    <div className="themes" role="group" aria-label="Zeitstand">
      {(['2011', '2022', 'change'] as const).map(layer => <button key={layer}
        aria-pressed={value.layer === layer} onClick={() => onChange({ ...value, layer })}>{historyLabels[layer]}</button>)}
    </div>
    {count !== undefined && <p className="history-note">
      {number.format(count)} von {number.format(catalog.cell_count)} Zellen mit {value.layer === 'change' ? 'zwei Zahlenwerten' : 'Zahlenwert'}
    </p>}
    <p className="history-note">2011: SAFE · 2022: Cell-Key. Kleine Unterschiede können durch Geheimhaltung entstehen.{' '}
      <a href={history.methodology_url} target="_blank" rel="noreferrer">Methodik</a>
    </p>
  </section>
}

export function ChangeLegend({ catalog, value }: Props) {
  const entry = catalog.history!.indicators[value.indicator]
  const scale = changeScale(entry)
  return <section className="legend" aria-label="Legende der Veränderung">
    <div className="section-title"><h2>2022 minus 2011</h2><span>Personen je Zelle</span></div>
    <ul className="change-scale">
      {scale.labels.map((label, index) => <li key={label}>
        <i style={{ backgroundColor: scale.palette[index] }} />{label}
      </li>)}
    </ul>
    <p className="missing"><i /> Kein Vergleichswert für die Zelle</p>
  </section>
}

export function HistoryDetails({ catalog, value, cell, onClear }: Props & { cell: Cell | null; onClear: () => void }) {
  const historical = catalog.history!.indicators[value.indicator].historical
  const current = catalog.indicators[value.indicator]
  const difference = cell?.[historyProperty(value.indicator, 'change')]
  const row = (key: string, reference: string) => {
    const raw = cell?.[key]
    const flag = String(cell?.[key + '_status'] ?? (typeof raw === 'number' ? 'valid' : 'missing'))
    return <div><dt>{date(reference)}</dt><dd>
      {typeof raw === 'number' && <strong>{number.format(raw)} {current.unit}</strong>}
      {statusLabels[flag] && <small>{statusLabels[flag]}</small>}
    </dd></div>
  }
  return <section className="details" aria-label="Zelldetails Zeitvergleich" aria-live="polite">
    <div className="section-title"><h2>Zelldetails</h2>{cell && <button className="clear icon-button"
      onClick={onClear} aria-label="Zellauswahl schließen"><X size={16} /></button>}</div>
    {cell ? <>
      <code>{cell.grid_id}</code>
      <dl>
        {row(historyProperty(value.indicator, '2011'), historical.reference_date)}
        {row(value.indicator, current.reference_date)}
        <div><dt>Veränderung</dt><dd>{typeof difference === 'number'
          ? <strong>{signedNumber.format(difference)} {current.unit}</strong> : <small>Nicht berechenbar</small>}</dd></div>
      </dl>
      {cell.area_share < 1 && <p className="edge">Randzelle · beide Werte gelten für die ganze Rasterzelle.</p>}
    </> : <p className="history-note">Wähle eine Rasterzelle, um beide Stichtage zu vergleichen.</p>}
  </section>
}
