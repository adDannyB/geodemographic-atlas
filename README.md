# GeoDemographic Atlas

Der Atlas zeigt amtliche Zensus-2022-Ergebnisse auf dem 100-m-INSPIRE-Raster der Stadt Osnabrück. Neben Einwohnerzahl und Durchschnittsalter enthält er fünf Altersgruppen, sechs private Haushaltsgrößen, die mittlere Haushaltsgröße und 13 Typen von Kernfamilien. Die neuen Ebenen stehen im Menü **Weitere Kartenebenen**.

## Lokal starten

Voraussetzungen sind Python 3.12, Node.js ab 22.12, npm und ein Browser mit WebGL. Der erste Lauf benötigt Internetzugang für Abhängigkeiten und rund 137 MB amtliche Rohdaten. Die Grundkarte lädt OpenStreetMap-basierte Vektorkacheln von OpenFreeMap.

```bash
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.lock
.venv/bin/python -m pipeline run --region osnabrueck
cd frontend
npm ci
npm run dev
```

Öffne [den Atlas](http://localhost:5173/). Die Pipeline prüft die archivierten Quellen gegen die konfigurierten SHA-256-Prüfsummen. Ein erneuter Lauf mit bereits vollständigem Cache funktioniert mit `--offline`. Der Webexport wird beim nächsten Regionenlauf ausgetauscht.

## Prüfen

```bash
.venv/bin/python -m pytest
cd frontend
npm run build
npx playwright install chromium
npm test
```

`ATLAS_CHROMIUM` kann alternativ auf die ausführbare Datei eines bereits installierten Chromium-Browsers zeigen. Der Browser-Test verwendet den Produktionsbuild und lädt für den Online-Test echte OpenFreeMap-Kacheln. Der Python-Integrationstest verwendet den lokalen Rohdaten-Cache.

## Daten und Architektur

| Pfad | Inhalt |
|---|---|
| `config/` | Regionsgrenze, Quellen, Prüfsummen, Zensus-Merkmale und Kartenstile |
| `data/raw/` | Unveränderte Zensus-ZIPs und amtliche Stadtgrenze mit Abrufmetadaten |
| `data/processed/osnabrueck/` | Raster und Region als GeoParquet, Regionszuordnung, lange Faktentabelle und Katalog als Parquet |
| `frontend/public/atlas/` | GeoJSON in WGS84 und Indikatorenkatalog für MapLibre |

Die Analyse funktioniert lokal mit DuckDB. Beispiel aus dem Projektverzeichnis, mit aktiviertem Python-Environment:

```bash
.venv/bin/python -c "import duckdb; duckdb.sql(\"SELECT indicator_id, quality_status, count(*) FROM read_parquet('data/processed/osnabrueck/fact_population.parquet') GROUP BY ALL ORDER BY ALL\").show()"
```

Die veröffentlichten Zensuswerte können durch die Cell-Key-Methode verändert sein. Die Abdeckung variiert je Merkmal. Amtliche Strichzeichen und statistisch unsichere Zahlen werden in den Zelldetails getrennt ausgewiesen. Randzellen zeigen die veröffentlichten Werte für die gesamte Zelle. Der Flächenanteil dient der räumlichen Einordnung.

Die Datenprodukte und Kartenvisualisierung sind im [Implementierungsprotokoll](docs/Implementierung_v0.1.md) beschrieben. Die ergänzten Quellen und ihre Abdeckung stehen im [Entwicklungsplan](docs/Entwicklungsplan_Geodemographic_Atlas.md#meilenstein-3--datenanreicherung).
