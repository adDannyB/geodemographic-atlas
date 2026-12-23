# Technologie-Stack

## Grundsatz

Der Prototyp soll lokal auf einem MacBook entwickelbar sein, ohne kostenpflichtige Datenbank oder zwingende Cloud-Infrastruktur. Technologien werden nach Eignung für das MVP und spätere Skalierbarkeit ausgewählt.

## Empfohlener Stack

| Komponente | Technologie | Aufgabe | Einführung |
|---|---|---|---|
| Frontend | React, TypeScript, Vite | Webanwendung und Build-Prozess | MVP |
| Kartenengine | MapLibre GL JS | Interaktive Grundkarte, Rasterpolygone | MVP |
| Grundkarte | OpenStreetMap-basierte Kartenquelle; perspektivisch VersaTiles | Kartografischer Hintergrund | MVP / Ausbau |
| Datenverarbeitung | Python | Import, Validierung, Transformation | MVP |
| Geodatenverarbeitung | GeoPandas, Shapely, PyProj | Geometrien, Projektionen, räumliche Verschneidung | MVP |
| Analytische Datenbank | DuckDB, bei Bedarf Spatial Extension | SQL-Analysen und Abfragen | MVP |
| Speicherformat | Parquet / GeoParquet | Effiziente, portable Datenspeicherung | MVP |
| Datenbereitstellung | GeoJSON | Kompakter Export für Osnabrück | MVP |
| Tests | pytest; Frontend-Tests und Browser-Smoke-Test | Daten- und Funktionsqualität | MVP |
| Versionsverwaltung | Git / GitHub | Gemeinsame Entwicklung | MVP |
| Erweiterte Kartendarstellung | deck.gl | 3D, weitere hochperformante Layer | Ausbau |
| Datenbereitstellung | PMTiles | Räumlich gekachelte Vektordaten | Ausbau |
| Analytik | Jupyter, scikit-learn | Exploration und Gebietstypologien | Ausbau |
| Statistikvisualisierung | D3.js, falls benötigt | Individuelle statistische Darstellungen | Ausbau |
| API / Orchestrierung | Bedarfsabhängig | Dynamische Abfragen und automatisierte Importe | Ausbau |

## Begründung der wichtigsten Entscheidungen

### DuckDB und GeoParquet

DuckDB benötigt keinen separaten Datenbankserver. SQL-Abfragen und portable Dateien ermöglichen eine einfache, lokale Entwicklungsumgebung. Die Spatial Extension erweitert die Möglichkeiten für räumliche Abfragen; sie ist separat zu installieren und bei der gewählten Umgebung zu testen.

GeoParquet hält die Daten unabhängig von einer konkreten Datenbank. Bei größeren Regionen können partitionierte Daten oder ein Cloud-Warehouse ergänzt werden. Eine Migration ist möglich, aber nicht automatisch ohne Anpassungen an räumliche Funktionen und Datenformate.

### MapLibre und VersaTiles

MapLibre ermöglicht eine offene Kartenengine mit eigenständig gestaltbaren Daten-Layern. Eine OSM-basierte Karte liefert den räumlichen Kontext, analytische Daten werden separat angezeigt.

VersaTiles bietet eine geeignete Perspektive für selbst kontrollierte Vektorkarten und helle/dunkle Kartenstile. Für den ersten Durchstich kann eine zulässige OSM-basierte Kartenquelle genutzt werden. Die öffentlichen OSM-Tile-Server sind keine garantierte Produktionsinfrastruktur. Ein neutraler Kartenstil ist für thematische Layer meist besser geeignet als eine detailreiche Straßenkarte.

### GeoJSON und PMTiles

Etwa 12.000 Rasterzellen für Osnabrück sind überschaubar; die tatsächliche Dateigröße und Renderleistung werden dennoch gemessen. GeoJSON ist eine einfache Schnittstelle für den ersten Durchstich. Später sollen räumlich gekachelte Daten z. B. über PMTiles geladen werden.

## Entwicklungsumgebung

- Git und Zugriff auf ein Repository
- Python mit lokaler virtueller Umgebung (kein globales sudo erforderlich)
- Node.js und ein Paketmanager
- Browser und Code-Editor
- Optional Claude Code oder Codex zur Implementierung

Konkrete Python- und Node-Versionen sowie kompatible Abhängigkeitsversionen werden beim Aufsetzen des Projekts ausgewählt und über Lockfiles fixiert. Installation und Build müssen auf dem Entwicklungsrechner reproduzierbar sein.

## Technische Referenzen

- [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/)
- [VersaTiles](https://versatiles.org/)
- [deck.gl](https://deck.gl/)
- [DuckDB Spatial](https://duckdb.org/docs/stable/core_extensions/spatial/overview)
- [GeoParquet](https://geoparquet.org/)
- [GeoPandas](https://geopandas.org/)
- [PMTiles](https://docs.protomaps.com/pmtiles/)
- [OSM Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/)

Die Technologien sind Architekturentscheidungen für das geplante Projekt, noch keine getestete Installationsmatrix.
