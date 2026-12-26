# GeoDemographic Atlas

Der Atlas zeigt amtliche Zensus-2022-Ergebnisse auf dem 100-m-INSPIRE-Raster der Stadt Osnabrück. Neben Einwohnerzahl und Durchschnittsalter enthält er fünf Altersgruppen, sechs private Haushaltsgrößen, die mittlere Haushaltsgröße und 13 Typen von Kernfamilien. Unter **Weitere Kartenebenen** stehen auch Nettokaltmiete, Eigentümerquote, Leerstandsquote und Wohnfläche. Die Bereiche **OpenStreetMap** und **Gebiete** steuern Gebäude, Grünflächen, POIs sowie Profile und Vergleiche für Stadtteile und statistische Bezirke.

## Lokal starten

Voraussetzungen sind Python 3.12, Node.js ab 22.12, npm und ein Browser mit WebGL. Der erste Lauf benötigt Internetzugang für Abhängigkeiten und rund 667 MB Rohdaten von Destatis, der Stadt Osnabrück und dem BBBike-OSM-Download. Die Grundkarte lädt OpenStreetMap-basierte Vektorkacheln von OpenFreeMap.

```bash
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.lock
.venv/bin/python -m pipeline run --region osnabrueck
cd frontend
npm ci
npm run dev
```

Öffne [den Atlas](http://localhost:5173/). Die Pipeline prüft amtliche Quelldateien gegen konfigurierte SHA-256-Prüfsummen. Für den laufend aktualisierten BBBike-Auszug protokolliert sie Prüfsumme, Abrufdatum und den Datenstand im PBF-Header. Ein erneuter Lauf mit bereits vollständigem Cache funktioniert mit `--offline`. Der Webexport wird beim nächsten Regionenlauf ausgetauscht.

## Kartenansicht und Export

- **3D** zeichnet pro Rasterzelle eine Säule mit 2 m Kartenhöhe je veröffentlichter Person. Das gewählte Merkmal bestimmt die Farbe. Neigung und Drehung lassen sich über die Kartenregler oder direkt auf der Karte steuern.
- **Bivariat** kombiniert zwei verschiedene Merkmale. Die 3×3-Legende ordnet X horizontal und Y vertikal an. Grau kennzeichnet eine Zelle, für die mindestens einer der beiden Zahlenwerte fehlt oder uneindeutig ist.
- **Zeitvergleich** zeigt Einwohnerzahl und fünf Altersgruppen für 2011, für 2022 oder als Differenz auf denselben 100-m-Zellen. Ein Zellklick zeigt beide Stichtage und die Veränderung. Die Legende und die Abdeckungsangabe unterscheiden fehlende Vergleichswerte von einer Veränderung um null.
- **Typologie** zeigt modellierte Gebietstypen aus vier Zensusmerkmalen von 2022. Wähle einen Typ in der Legende, um ihn auf der Karte hervorzuheben und sein Profil zu sehen. Ein Zellklick zeigt die Werte der Zelle neben den Medianen ihres Typs und aller typisierten Rasterzellen.
- **PNG exportieren** speichert den aktuellen Kartenausschnitt mit der passenden Legende, den Quellen der sichtbaren Ebenen und ihren Datenständen. In 3D bleibt die gewählte Perspektive im Bild erhalten.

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
| `data/raw/` | Unveränderte Zensus-ZIPs, amtliche Geometrien und OSM-PBF mit Abrufmetadaten |
| `data/processed/osnabrueck/` | Geometrien, Gebietszuordnungen, Zensus-Fakten und Gebietsprofile im Parquet-Format. OSM-Analysedaten liegen im Unterverzeichnis `osm/`. |
| `frontend/public/atlas/` | GeoJSON in WGS84, Indikatorenkatalog und Gebietsprofile für MapLibre. Die drei OSM-Dateien lädt die Karte beim Einschalten. |

Die Analyse funktioniert lokal mit DuckDB. Beispiel aus dem Projektverzeichnis, mit aktiviertem Python-Environment:

```bash
.venv/bin/python -c "import duckdb; duckdb.sql(\"SELECT indicator_id, quality_status, count(*) FROM read_parquet('data/processed/osnabrueck/fact_population.parquet') GROUP BY ALL ORDER BY ALL\").show()"
```

Die veröffentlichten Zensuswerte können durch die Cell-Key-Methode verändert sein. Die Abdeckung variiert je Merkmal. Amtliche Strichzeichen und statistisch unsichere Zahlen werden in den Zelldetails getrennt ausgewiesen. Randzellen zeigen die veröffentlichten Werte für die gesamte Zelle. Der Flächenanteil dient der räumlichen Einordnung.

Die Datenprodukte und Kartenvisualisierung sind im [Implementierungsprotokoll](docs/Implementierung_v0.1.md) beschrieben. Die ergänzten Quellen und ihre Abdeckung stehen im [Entwicklungsplan](docs/Entwicklungsplan_Geodemographic_Atlas.md#meilenstein-3--datenanreicherung).

## Gebietsprofile

Wähle unter **Gebietsebene** die Stadtteile oder statistischen Bezirke aus. Klicke ein Gebiet auf der Karte an oder wähle es unter **Profilgebiet**. Ein zweites Gebiet derselben Ebene kannst du danebenstellen. Die Profile weisen bei Zensuswerten aus, für wie viele zugeordnete Rasterzellen Zahlen vorliegen. Mediane beziehen sich auf die Zellwerte. Summen der Rasterwerte können von amtlichen Gebietszahlen abweichen.

Der lokale OSM-Auszug und seine Ableitungen stehen unter der [Open Database License](https://www.openstreetmap.org/copyright). [© OpenStreetMap-Mitwirkende, Stadtauszug von BBBike](https://download.bbbike.org/osm/bbbike/Osnabrueck/).
