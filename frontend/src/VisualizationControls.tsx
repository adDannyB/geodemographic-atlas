import type { Indicator } from './data'
import {
  bivariateBreaks, bivariateColumns, bivariateRows, metersPerPerson, modeLabels, pairColor, rangeLabels, type ViewMode,
} from './visualization'

export function ModePicker({ value, history, typology, onChange }: {
  value: ViewMode; history: boolean; typology: boolean; onChange: (mode: ViewMode) => void
}) {
  return <div className="mode-picker themes" role="group" aria-label="Kartenansicht">
    {Object.entries(modeLabels).filter(([id]) => (id !== 'history' || history) && (id !== 'typology' || typology))
      .map(([id, label]) => <button key={id} type="button"
      aria-pressed={id === value} onClick={() => onChange(id as ViewMode)}>{label}</button>)}
  </div>
}

export function BivariateLegend({ x, y }: { x: Indicator; y: Indicator }) {
  const xLabels = rangeLabels(bivariateBreaks(x))
  const yLabels = rangeLabels(bivariateBreaks(y))
  return <section className="legend bivariate" aria-label="Bivariate Farblegende">
    <h2>Farblegende</h2>
    <p>Y ↑ {y.label} ({y.unit})</p>
    <table aria-label="Neun Farbklassen für beide Merkmale">
      <thead><tr><th scope="col">Y / X</th>{xLabels.map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{bivariateRows.map(row => <tr key={row}>
        <th scope="row">{yLabels[row]}</th>
        {bivariateColumns.map(col => <td key={col} style={{ backgroundColor: pairColor(col, row) }}>
          <span className="visually-hidden">{`X ${xLabels[col]} ${x.unit}, Y ${yLabels[row]} ${y.unit}`}</span>
        </td>)}
      </tr>)}</tbody>
    </table>
    <p>X → {x.label} ({x.unit})</p>
    <p className="missing"><i /> Mindestens ein Wert fehlt oder ist uneindeutig</p>
  </section>
}

export function HeightLegend() {
  return <p className="height-legend"><strong>Säulenhöhe</strong> {metersPerPerson} m je veröffentlichter Person. Bei 0 oder ohne Einwohnerwert erscheint keine Säule.</p>
}
