# Welche Daten wir benötigen

## GeoDemographic Atlas – Pilotregion Osnabrück

Ziel ist es, unterschiedliche öffentliche Geodaten auf Basis des 100-m-INSPIRE-Rasters zu integrieren. OpenStreetMap dient als kartografische Grundlage und als zusätzliche Quelle für räumliche Merkmale. Osnabrück ist die erste Untersuchungsregion.

## 1. Priorisierung der Datenquellen

| Datenquelle | Inhalte | Priorität |
|---|---|---|
| OpenStreetMap | Kartografische Grundlage | P0 |
| INSPIRE 100 m | Rastergeometrie und IDs | P0 |
| Stadtgrenze Osnabrück | Abgrenzung des Untersuchungsgebiets | P0 |
| Zensus 2022 | Einwohnerzahl | P0 |
| Zensus 2022 | Durchschnittsalter | P0 |
| Zensus 2022 | Altersgruppen | P0 |
| Zensus 2022 | Haushalts- und Familienstruktur | P0 |
| Zensus 2022 | Mieten, Eigentümerquote, Wohnfläche | P0 |
| Stadt Osnabrück | Stadtteile und statistische Bezirke | P1 |
| OpenStreetMap | Gebäude, Gebäudeflächen | P1 |
| OpenStreetMap | Einzelhandel, Gastronomie, Schulen, Kultur | P1 |
| OpenStreetMap | Grünflächen, Parks, Spielplätze | P1 |
| Zensus 2011 | Historische Vergleichsdaten | P1 |
| Bundesnetzagentur | Breitband- und Mobilfunkversorgung | P2 |
| IÖR-Monitor | Siedlungsstruktur, Versiegelung | P2 |
| Weitere Quellen | Einkommen, Kaufkraft, Milieus | P2 |

- **P0:** Geodatenfundament und erste demografische Datenebenen. Für den ersten technischen Durchstich genügen neben der Grundkarte, dem Raster und der Stadtgrenze die Einwohnerzahl und das Durchschnittsalter.
- **P1:** Erweiterte lokale Daten und historische Vergleiche.
- **P2:** Weitere thematische Datenquellen; Verfügbarkeit und Lizenzierung sind im Detail zu prüfen.

## 2. Konkrete Bezugsquellen

| Quelle | Zugang | Format / Integration |
|---|---|---|
| Statistisches Bundesamt | [Zensus 2022 und 2011 – Gitterdaten](https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Bevoelkerung/Zensus2022/_publikationen.html) | CSV/ZIP; Join über Raster-ID |
| Bundesamt für Kartographie und Geodäsie | [GeoGitter INSPIRE](https://gdz.bkg.bund.de/index.php/default/open-data/geographische-gitter-fur-deutschland-in-lambert-projektion-geogitter-inspire.html) | Rastergeometrie; CSV, GeoPackage, Shapefile |
| Stadt Osnabrück | [WFS Verwaltungsgrenzen](https://www.geoportal.de/info/a94aa93f-78fc-46a9-beb3-b886849e46bb) | WFS; räumliche Abgrenzung |
| Stadt Osnabrück | [WFS Statistik](https://www.geoportal.de/info/7c324f18-3cda-4527-97fb-39744eafff7d) | WFS; Stadtteile, Bezirke und Baublöcke |
| OpenStreetMap | [Geofabrik-Datenextrakte](https://download.geofabrik.de/) | OSM PBF; Spatial Join und Aggregation |
| OpenStreetMap | [Overpass Turbo](https://overpass-turbo.eu/) | Abfragen kleiner Untersuchungsgebiete |
| Bundesnetzagentur | [Gigabit-Grundbuch – Downloads](https://www.dsc.bund.de/GIGA/DE/Downloads_Suche/start.html) | Produktabhängige Rasterdaten |
| Leibniz-Institut für ökologische Raumentwicklung | [IÖR-Monitor](https://www.ioer-monitor.de/) | Indikatorabhängiger Download oder Geodatendienst |
| SINUS-Institut | [Milieus in der Microgeographie](https://www.sinus-institut.de/sinus-milieus/milieus-in-der-microgeographie) | Kommerzielle, modellierte Milieudaten; optional |

## 3. Zensus 2022: demografische und wohnungsbezogene Merkmale

Die amtlichen Ergebnisse beziehen sich auf den Stichtag 15. Mai 2022. Die Gitterdaten stehen kostenlos als ZIP-Archive mit CSV-Dateien und Datensatzbeschreibungen zur Verfügung.

Für die erste Entwicklungsphase werden folgende Merkmale vorgesehen:

| Merkmal | Einheit / Inhalt |
|---|---|
| Einwohnerzahl | Personen je Rasterzelle |
| Durchschnittsalter | Jahre |
| Altersstruktur | Personen nach Altersgruppen |
| Durchschnittliche Haushaltsgröße | Personen je Haushalt |
| Haushaltsgrößenverteilung | Haushalte nach Größe |
| Familienstruktur | Familien nach Typ |
| Eigentümerquote | Prozent |
| Durchschnittliche Nettokaltmiete | Euro je m² (gemäß Datensatzbeschreibung) |
| Durchschnittliche Wohnfläche | m² je Wohnung bzw. Bewohner |

Die Datensatzbeschreibungen sind vor dem Import auszuwerten, insbesondere hinsichtlich Grundgesamtheit, Einheiten, Geheimhaltung und fehlenden Werten. Die Zensus-Daten sollen mit Namensnennung entsprechend ihrer Datenlizenz eingebunden werden.

## 4. OpenStreetMap: Grundkarte und räumliche Merkmale

OpenStreetMap erfüllt zwei unterschiedliche Funktionen:

1. Darstellung der kartografischen Grundkarte (beispielsweise mit MapLibre und einer OSM-basierten Kartenquelle).
2. Bereitstellung räumlicher Objekte für eigene analytische Merkmale.

Mögliche abgeleitete Merkmale:

- Anzahl und Grundfläche von Gebäuden je Rasterzelle
- Anzahl von Einzelhandelsgeschäften und gastronomischen Einrichtungen
- Schulen, Kindertagesstätten und kulturelle Einrichtungen
- Grünflächenanteile, Parks und Spielplätze
- ÖPNV-Haltestellen und weitere Infrastruktur

Punktobjekte werden räumlich zugeordnet; Flächenobjekte können über Flächenschnittmengen aggregiert werden. Die Vollständigkeit und Aktualität der OSM-Objekte kann regional variieren. Die ODbL, Namensnennung und Nutzungsbedingungen der verwendeten Karten- und Abfragedienste sind zu berücksichtigen.

- [OSM – Urheberrecht und Lizenz](https://www.openstreetmap.org/copyright)
- [OSM Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/)

## 5. Räumliche Integration

Das INSPIRE-Raster (100 × 100 m, EPSG:3035) bildet die gemeinsame geografische Referenzdimension.

- Bereits kompatible Rasterdaten werden über die INSPIRE-Zell-ID zusammengeführt.
- Punktdaten werden mittels Spatial Join zugeordnet.
- Linien- und Flächendaten werden über geometrische Verschneidung aggregiert.
- Abweichende Raster werden nur nach Prüfung von Referenzsystem, Rasterursprung, Auflösung und Merkmalsdefinition harmonisiert.
- Gröber aufgelöste Daten dürfen nicht als tatsächlich auf 100 m erhobene Daten ausgegeben werden.
- Randzellen behalten ihre originale Zell-ID und Geometrie; bei Gebietsauswertungen werden Grenzzellen transparent behandelt.

## 6. Metadaten und Qualität

Für jede Datenquelle bzw. jedes Merkmal sollen im Datenkatalog mindestens folgende Informationen dokumentiert sein:

- Anbieter und Bezugspunkt (URL)
- Lizenz und erforderliche Namensnennung
- Erhebungsstichtag bzw. Gültigkeitszeitraum und Abrufdatum
- Ursprüngliche räumliche Auflösung
- Dateiformat und Koordinatenreferenzsystem
- Merkmalsdefinition, Einheit und Grundgesamtheit
- Zuordnungs- und Aggregationsverfahren
- Bedeutung fehlender, geheim gehaltener und modellierter Werte
- Bekannte Qualitäts- und Nutzungseinschränkungen

## 7. Offene Punkte

- Die konkreten Downloadlinks und CSV-Schemata der einzelnen Zensus-Merkmale sind im Zuge der Implementierung zu prüfen.
- Bei den kommunalen WFS-Diensten sind die jeweils aktuellen Nutzungsbedingungen vor einer öffentlichen Weiterveröffentlichung zu klären.
- Für Breitband-, Mobilfunk- und IÖR-Indikatoren sind Rasterkompatibilität, Datenstand und Lizenz pro Produkt zu verifizieren.
- Frei verfügbare, bundesweite Einkommens- und Milieudaten im 100-m-Raster wurden bislang nicht identifiziert.
- Eine eigene Gebietstypologie auf Basis öffentlicher Strukturdaten ist möglich, aber nicht mit empirisch erhobenen soziokulturellen Milieus gleichzusetzen.
