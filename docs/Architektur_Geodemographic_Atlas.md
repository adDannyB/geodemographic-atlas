# Architektur

## GeoDemographic Atlas – Pilotregion Osnabrück

Die Architektur trennt Datenbeschaffung, räumliche Datenverarbeitung, analytische Datenhaltung und Visualisierung. Der erste Prototyp soll lokal und ohne zwingende Cloud-Infrastruktur funktionieren. Die Webanwendung ist dabei nur ein Consumer der aufbereiteten Geodaten.

## Zielarchitektur

```mermaid
flowchart TD
    Z[Zensus] --> I[Ingestion]
    O[OpenStreetMap] --> I
    S[Stadt Osnabrück] --> I
    W[Weitere Datenquellen] --> I
    I --> R[Raw Data]
    R --> P[Geospatial Processing]
    P --> V[Validierung]
    V --> D[Geodemographic Data Mart]
    D --> E[GeoJSON / später PMTiles und API]
    D --> A[SQL, Python und Jupyter]
    E --> F[Interaktiver Atlas]
    O --> B[OSM-basierte Grundkarte]
    B --> F
```

## 1. Ingestion Layer

Quellenspezifische Python-Importmodule beziehen Daten anhand deklarativer Quellenkonfigurationen.

- Download und unveränderte Ablage der Ausgangsdaten.
- Erfassung von Quelle, Abrufdatum, Datenstand, Lizenz und Prüfsumme.
- Wiederholbare Importe mit lokalem Cache.
- Fehler frühzeitig und nachvollziehbar melden.

## 2. Raw Data

Originaldaten bleiben als Ausgangspunkt für reproduzierbare Verarbeitung erhalten (z. B. CSV, ZIP, GeoPackage, GeoTIFF oder OSM PBF). Raw-Daten werden nicht manuell verändert. Große Quelldateien werden nicht in Git eingecheckt.

## 3. Geospatial Processing

Python, GeoPandas, Shapely, PyProj und DuckDB übernehmen:

- Auswahl der Untersuchungsregion anhand einer Stadtgrenze.
- Erzeugung bzw. Übernahme des standardisierten, korrekt ausgerichteten 100-m-INSPIRE-Rasters in EPSG:3035.
- Abgleich kompatibler Datensätze anhand der Raster-ID.
- Transformation, räumliche Verschneidung und Aggregation weiterer Geodaten.
- Vereinheitlichung von Merkmalen, Einheiten und fehlenden Werten.

Rastergrenzen bleiben auch an administrativen Gebietsgrenzen unverändert. Angeschnittene Zellen werden gekennzeichnet, nicht mit neuen IDs versehen. Eine Rasterzelle kann mehrere administrative Gebiete schneiden.

## 4. Data Mart und Analytics

GeoParquet dient als portables Speicherformat für aufbereitete Geometrien und Merkmalsdaten; DuckDB als lokale analytische Abfrageschicht.

Die zentrale geografische Referenz ist die INSPIRE-Zell-ID. Merkmale, Bezugszeitpunkte, Metadaten und Quellen werden separat modelliert. Damit sind neben der Karte auch Jupyter-Notebooks und SQL-Analysen möglich.

## 5. Data Access

Im MVP stellt die Pipeline eine kompakte GeoJSON-Datei in WGS84 sowie einen maschinenlesbaren Indikatorenkatalog bereit. Ein API-Server ist dafür nicht notwendig.

Später können dieselben Daten über PMTiles, räumlich partitionierte Datensätze und eine API bereitgestellt werden. Die Datenverarbeitung bleibt dabei unabhängig vom Frontend.

## 6. Frontend

React, TypeScript und MapLibre GL JS bilden die Basis der interaktiven Karte. Die OSM-basierte Grundkarte ist von den analytischen Raster-Layern getrennt.

- Kartenkomponente für Navigation und Grundkarte
- Indikatorenregister für Legenden, Einheiten und Formatierungen
- Raster-Layer für thematische Darstellung
- Detailansicht für die ausgewählte Zelle
- Später zusätzliche Visualisierungsmodule, etwa mit deck.gl

## 7. Skalierung und Betrieb

| MVP | Späterer Ausbau |
|---|---|
| Eine konfigurierbare Pilotregion | Beliebige Städte, Bundesländer, Deutschland |
| Lokaler Python-Workflow | Orchestrierte, automatisierte Datenpipeline |
| DuckDB und GeoParquet | Partitioniertes Data Warehouse bzw. Cloud-Backend bei Bedarf |
| Statisches GeoJSON | PMTiles, Vektortiles, optional API |
| 2D-Rasterkarten | 3D, bivariate Karten, Zeitreihen, Typologien |

Bundesweite 100-m-Daten dürfen nicht einfach als eine einzige GeoJSON-Datei an den Browser übertragen werden. Hier sind räumliche Kachelung, geeignete Aggregationsstufen und bedarfsgerechtes Laden erforderlich.

## Architekturprinzipien

- Keine fest im Anwendungscode verankerte Pilotregion.
- Quellenspezifische Adapter statt monolithischer Importlogik.
- Rohdaten, abgeleitete Werte und Visualisierung strikt trennen.
- Datenqualität, Herkunft und Lizenz auch im Frontend nachvollziehbar machen.
- Keine unnötigen Infrastrukturabhängigkeiten im MVP.
- Schnittstellen und Exporte versionieren; neue Datenquellen möglichst rein konfigurativ ergänzen, soweit ihre Schemata dies zulassen.
