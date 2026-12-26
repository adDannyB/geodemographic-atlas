import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowUpRight, Grid2X2, Info, Layers2, Moon, MousePointer2, Sun, Users, X } from 'lucide-react'
import { date, loadAtlas, number, osmLabels, statusLabels, type OsmLayer, type Cell, type Indicator, type MapData, type Source, type Theme } from './data'
import { MapView } from './MapView'
import { AreaExplorer, noArea } from './AreaExplorer'
import { BivariateLegend, HeightLegend, ModePicker } from './VisualizationControls'
import { ChangeLegend, HistoryControls, HistoryDetails, type HistorySelection } from './HistoryControls'
import { TypologyDetails, TypologyLegend } from './TypologyControls'
import { heightIndicator, type ViewMode } from './visualization'
import '@fontsource/dm-sans/400.css'
import '@fontsource/dm-sans/500.css'
import '@fontsource/dm-sans/600.css'
import '@fontsource/dm-sans/700.css'
import '@fontsource/instrument-serif/400.css'
import './styles.css'

function Legend({ indicator }: { indicator: Indicator }) {
  const { breaks, palette, unit } = indicator
  return <section aria-label="Farblegende" className="legend">
    <div className="section-title"><h2>Farblegende</h2><span>{indicator.legend_unit ?? `${unit} je Zelle`}</span></div>
    {indicator.topic && indicator.topic !== 'Bevölkerung' && <p className="legend-indicator">{indicator.label}</p>}
    {indicator.numeric_count === 0
      ? <p className="missing">Für diese Ebene gibt es im Stadtgebiet keine veröffentlichten Zahlenwerte.</p>
      : <>
        <div className="legend-colors">{palette.map((color, index) =>
          <span key={color} style={{ background: color }} title={index === 0 ? `< ${number.format(breaks[0])} ${unit}` :
            index === breaks.length ? `≥ ${number.format(breaks[index - 1])} ${unit}` :
            `${number.format(breaks[index - 1])} bis unter ${number.format(breaks[index])} ${unit}`} />)}
        </div>
        <div className="legend-labels"><span>0</span>{breaks.map(value => <span key={value}>{number.format(value)}</span>)}<span aria-hidden="true">+</span></div>
      </>}
    <p className="missing"><i /> {indicator.zero_marker ? 'Ohne eindeutigen Zahlenwert' : 'Kein Wert veröffentlicht'}</p>
  </section>
}

function Details({ selected, indicators, activeId, mode, secondary, onClose }: {
  selected: Cell | null; indicators: Record<string, Indicator>; activeId: string; mode: ViewMode
  secondary: string; onClose: () => void
}) {
  const topic = indicators[activeId].topic
  const entries = Object.entries(indicators).filter(([, entry]) => entry.topic === topic)
  const row = ([id, indicator]: [string, Indicator], role = '') => {
    const value = selected?.[id]
    const status = String(selected?.[id + '_status'] ?? (typeof value === 'number' ? 'valid' : 'missing'))
    return <div key={id}><dt>{role}{indicator.label}</dt><dd>
      {typeof value === 'number' && <strong>{new Intl.NumberFormat('de-DE', {
        minimumFractionDigits: indicator.precision, maximumFractionDigits: indicator.precision,
      }).format(value)} {indicator.unit}</strong>}
      {statusLabels[status] && <small>{statusLabels[status]}</small>}
    </dd></div>
  }
  return <section className="details" aria-label="Zelldetails" aria-live="polite">
    <div className="section-title"><h2>Zelldetails</h2>{selected && <button className="clear icon-button"
      onClick={onClose} aria-label="Zellauswahl schließen"><X size={16} /></button>}</div>
    {selected ? <>
      <code>{selected.grid_id}</code>
      {mode === 'bivariate' ? <dl>
        {row([activeId, indicators[activeId]], 'X · ')}
        {row([secondary, indicators[secondary]], 'Y · ')}
      </dl> : mode === '3d' ? <dl>
        {row([activeId, indicators[activeId]], activeId === heightIndicator ? 'Farbe und Höhe · ' : 'Farbe · ')}
        {activeId !== heightIndicator && row([heightIndicator, indicators[heightIndicator]], 'Höhe · ')}
      </dl> : entries.length <= 2 ? <dl>{entries.map(entry => row(entry))}</dl> : <>
        <dl>{row([activeId, indicators[activeId]])}</dl>
        <details key={topic} className="more-values">
          <summary>Weitere Werte · {topic}</summary>
          <dl>{entries.filter(([id]) => id !== activeId).map(entry => row(entry))}</dl>
        </details>
      </>}
      {selected.area_share < 1 && <p className="edge">Randzelle · {new Intl.NumberFormat('de-DE', {
        style: 'percent', maximumFractionDigits: 1,
      }).format(selected.area_share)} der Fläche im Stadtgebiet. Die Werte beziehen sich auf die ganze Zelle.</p>}
    </> : <div className="empty"><MousePointer2 size={20} /><p>Wähle eine Rasterzelle auf der Karte, um ihre Zensuswerte zu sehen.</p></div>}
  </section>
}

function SourceEntry({ source }: { source: Source }) {
  return <div className="source-entry">
    <a href={source.metadata_url ?? source.url} target="_blank" rel="noreferrer">{source.attribution} <ArrowUpRight size={13} /></a>
    <a href={source.license_url} target="_blank" rel="noreferrer">{source.license}</a>
  </div>
}

function AtlasView({ data }: { data: MapData }) {
  const { catalog } = data
  const [indicator, setIndicator] = useState(Object.keys(catalog.indicators)[0])
  const [mode, setMode] = useState<ViewMode>('flat')
  const [activeType, setActiveType] = useState<string | null>(null)
  const [history, setHistory] = useState<HistorySelection>({
    indicator: Object.keys(catalog.history?.indicators ?? {})[0] ?? 'population', layer: 'change',
  })
  const [secondary, setSecondary] = useState('average_age')
  const [opacity, setOpacity] = useState(.86)
  const [grid, setGrid] = useState(false)
  const [theme, setTheme] = useState<Theme>('dark')
  const [selected, setSelected] = useState<Cell | null>(null)
  const [areas, setAreas] = useState(noArea)
  const [osm, setOsm] = useState<OsmLayer[]>([])
  const dialog = useRef<HTMLDialogElement>(null)
  const active = catalog.indicators[indicator]
  const entries = Object.entries(catalog.indicators)
  const secondaryId = secondary !== indicator && catalog.indicators[secondary]
    ? secondary : entries.find(([id]) => id !== indicator)![0]
  const baseline = entries.filter(([, entry]) => !entry.topic || entry.topic === 'Bevölkerung')
  const topics = new Map<string, typeof entries>()
  for (const [id, entry] of entries) {
    if (entry.topic && entry.topic !== 'Bevölkerung') {
      const options = topics.get(entry.topic) ?? []
      options.push([id, entry])
      topics.set(entry.topic, options)
    }
  }
  const sources = [...new Map(entries.map(([, entry]) => [entry.url, entry])).values()]
  const historicalSources = [...new Map(Object.values(catalog.history?.indicators ?? {}).map(
    ({ historical }) => [historical.url, historical],
  )).values()]
  const historical = catalog.history?.indicators[history.indicator]
  const compare = mode === 'history' && historical
  const typology = mode === 'typology' ? catalog.typology : undefined

  return <div className="app">
    <header className="header">
      <div className="brand"><div className="brand-icon"><Grid2X2 size={20} strokeWidth={2.2} /></div>
        <span>GeoDemographic <b>Atlas</b></span></div>
      <div className="header-actions">
        <span className="header-date">{compare ? 'Zensus 2011 · 2022' : 'Zensus 2022'}</span>
        <button className="sources-button" onClick={() => dialog.current?.showModal()}><Info size={16} /> <span>Datenquellen</span></button>
      </div>
    </header>
    <main>
      <aside className="sidebar" aria-label="Kartensteuerung">
        <div className="place">
          <div className="eyebrow"><span /> Zensus im Raster</div>
          <h1>{catalog.region.name}</h1>
          <p>100 × 100 m <span>·</span> {number.format(catalog.cell_count)} Rasterzellen</p>
          <ModePicker value={mode} history={Boolean(historical)} typology={Boolean(catalog.typology)} onChange={setMode} />
        </div>
        {typology ? <TypologyLegend data={typology} total={catalog.cell_count} active={activeType} onChange={id => {
          setActiveType(id)
          setSelected(null)
        }} /> : compare ? <HistoryControls catalog={catalog} value={history} onChange={setHistory} /> :
        <section className="indicators" aria-label="Merkmale">
          <h2>Merkmal</h2>
          {mode === 'bivariate' ? <>
            <label className="axis-picker">Merkmal X
              <select className="indicator-select" value={indicator} onChange={event => {
                if (event.target.value === secondaryId) setSecondary(indicator)
                setIndicator(event.target.value)
              }}>
                {entries.map(([id, entry]) => <option key={id} value={id}>{entry.label}</option>)}
              </select>
            </label>
            <label className="axis-picker">Merkmal Y
              <select className="indicator-select" value={secondaryId} onChange={event => setSecondary(event.target.value)}>
                {entries.filter(([id]) => id !== indicator).map(([id, entry]) =>
                  <option key={id} value={id}>{entry.label}</option>)}
              </select>
            </label>
          </> : <>
            {baseline.map(([id, entry]) => {
              const Icon = id === 'population' ? Users : Layers2
              return <button key={id} type="button" className="indicator" aria-pressed={id === indicator}
                onClick={() => setIndicator(id)}>
                <Icon size={17} /> <span>{entry.label}</span><i />
              </button>
            })}
            {topics.size > 0 && <select className="indicator-select" aria-label="Weitere Kartenebenen"
              value={topics.has(active.topic ?? '') ? indicator : ''}
              onChange={event => setIndicator(event.target.value)}>
              <option value="" disabled>Weitere Kartenebenen …</option>
              {[...topics].map(([topic, options]) => <optgroup key={topic} label={topic}>
                {options.map(([id, entry]) => <option key={id} value={id}>{entry.label}</option>)}
              </optgroup>)}
            </select>}
          </>}
        </section>}
        {!typology && (compare ? (history.layer === 'change' ? <ChangeLegend catalog={catalog} value={history} /> :
          <Legend indicator={{
            ...catalog.indicators[history.indicator],
            ...(history.layer === '2011' ? { numeric_count: historical.historical_count, zero_marker: true } : {}),
          }} />) : mode === 'bivariate' ? <BivariateLegend x={active} y={catalog.indicators[secondaryId]} /> : <>
          <Legend indicator={active} />
          {mode === '3d' && <HeightLegend />}
        </>)}
        {!areas.level && typology && <TypologyDetails catalog={catalog} cell={selected} active={activeType}
          onClear={() => setSelected(null)} />}
        <section className="display" aria-label="Darstellung">
          <h2>Darstellung</h2>
          <label className="control-row" htmlFor="transparency">Transparenz <output>{Math.round((1 - opacity) * 100)} %</output></label>
          <input id="transparency" type="range" min="0" max="100" value={Math.round((1 - opacity) * 100)}
            onChange={event => setOpacity(1 - Number(event.target.value) / 100)} />
          <label className="control-row grid-toggle"><span><Grid2X2 size={14} /> Rastergrenzen</span>
            <input type="checkbox" role="switch" checked={grid} onChange={event => setGrid(event.target.checked)} />
          </label>
          <div className="themes" aria-label="Grundkarte">
            <button aria-pressed={theme === 'light'} onClick={() => setTheme('light')}><Sun size={15} /> Hell</button>
            <button aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}><Moon size={15} /> Dunkel</button>
          </div>
        </section>
        {!areas.level && !typology && (compare ? <HistoryDetails catalog={catalog} value={history} cell={selected}
          onClear={() => setSelected(null)} /> :
          <Details selected={selected} indicators={catalog.indicators} activeId={indicator} mode={mode}
            secondary={secondaryId} onClose={() => setSelected(null)} />)}
        {catalog.spatial && <section className="context-layers" aria-label="OSM-Kartenebenen">
          <h2>OpenStreetMap</h2>
          {(Object.keys(osmLabels) as OsmLayer[]).map(id => <label key={id} className="control-row grid-toggle">
            <span><i className={`osm-key osm-${id}`} />{osmLabels[id]}</span>
            <input type="checkbox" role="switch" checked={osm.includes(id)}
              onChange={event => {
                const enabled = event.target.checked
                setOsm(current => enabled ? [...current, id] : current.filter(layer => layer !== id))
              }} />
          </label>)}
          <small>Datenstand {date(catalog.spatial.osm.snapshot)}</small>
        </section>}
        <AreaExplorer data={data} value={areas} onChange={setAreas} />
      </aside>
      <MapView data={data} indicator={indicator} secondary={secondaryId} mode={mode} history={history} activeType={activeType}
        opacity={opacity} grid={grid} theme={theme}
        selected={selected} onSelect={setSelected} areas={areas} osm={osm}
        onAreaSelect={primary => setAreas(current => ({
          ...current, primary, comparison: current.comparison === primary ? '' : current.comparison,
        }))} />
    </main>
    <footer><span>{compare ? 'Stichtage' : 'Zensusstichtag'} <b>{compare
      ? `${date(historical.historical.reference_date)} → ${date(catalog.indicators[history.indicator].reference_date)}`
      : date(active.reference_date)}</b></span><span>INSPIRE · EPSG:3035</span></footer>
    <dialog ref={dialog} aria-labelledby="sources-heading">
      <form method="dialog"><button className="icon-button" aria-label="Datenquellen schließen"><X size={20} /></button></form>
      <h2 id="sources-heading">Datenquellen</h2>
      <p>Zensusstichtag {date(active.reference_date)} · INSPIRE-Raster mit {catalog.resolution_m} m Kantenlänge</p>
      {sources.map(entry => <section key={entry.url}>
        <h3>{entry.title ?? entry.label}</h3><p>{entry.definition}</p>
        {entry.release && <p>Veröffentlichung {entry.release}</p>}
        <SourceEntry source={entry} />
      </section>)}
      {historicalSources.map(entry => <section key={entry.url}>
        <h3>Zensus 2011 · {entry.title}</h3>
        <p>Stichtag {date(entry.reference_date)} · Veröffentlichung {entry.release}</p>
        <SourceEntry source={entry} />
      </section>)}
      <section><h3>Stadtgrenze</h3><SourceEntry source={catalog.boundary} /></section>
      {catalog.spatial && <>
        {Object.values(catalog.spatial.areas).map(source => <section key={source.url}>
          <h3>{source.label}</h3><SourceEntry source={source} />
        </section>)}
        <section><h3>Gebäude, Grünflächen und POIs</h3>
          <p>OSM-Stadtauszug vom {date(catalog.spatial.osm.snapshot)}.</p>
          <SourceEntry source={catalog.spatial.osm} />
        </section>
      </>}
      <section><h3>Grundkarte</h3><p><a href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap</a> · © OpenMapTiles · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap-Mitwirkende (ODbL)</a></p></section>
      <p>Die Cell-Key-Methode kann Zensuswerte verändern. Ein Strich steht für einen echten oder durch Geheimhaltung auf null geänderten Wert. Fehlende Einträge können ebenfalls durch Geheimhaltung bedingt sein. Veröffentlichte Teilsummen können vom Gesamtwert abweichen.</p>
    </dialog>
  </div>
}

function App() {
  const [data, setData] = useState<MapData>()
  const [error, setError] = useState('')
  useEffect(() => {
    loadAtlas().then(setData).catch((failure: Error) => setError(failure.message))
  }, [])
  if (!data) return <div className="loading" role={error ? 'alert' : 'status'}>
    <h1>GeoDemographic Atlas</h1><p>{error || 'Zensusdaten werden geladen …'}</p>
  </div>
  return <AtlasView data={data} />
}

createRoot(document.getElementById('root')!).render(<App />)
