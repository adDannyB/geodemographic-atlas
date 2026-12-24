# Entwicklungsplan

## Ziel

In kurzen, funktionsfähigen Entwicklungsstufen vom lokalen Datenimport zur interaktiven Karte gelangen. Der erste Meilenstein ist ein vollständiger Durchstich mit echten Daten für Osnabrück und ein Fundament für den späteren Ausbau.

## Meilenstein 1 – Geodatenfundament

Aufgaben:

- Git-Repository und Entwicklungsumgebung aufsetzen.
- Stadtgrenze und Referenzsystem verifizieren.
- INSPIRE-konformes Raster für Osnabrück erzeugen oder beziehen.
- Zensus-2022-Daten zur Einwohnerzahl und zum Durchschnittsalter importieren.
- Datenbeschreibungen, Lizenz und Metadaten erfassen.
- Raster-IDs, Referenzintegrität, fehlende Werte und Randzellen validieren.
- GeoParquet und einen ersten GeoJSON-Export erstellen.

Ergebnis: Reproduzierbarer Datenimport und validierter, räumlich referenzierter Datensatz.

Geschätzter Aufwand: 2–4 Stunden.

## Meilenstein 2 – Interaktive Karte

Aufgaben:

- React-/TypeScript-/Vite-Frontend initialisieren.
- MapLibre und OSM-basierte Grundkarte integrieren.
- 100-m-Raster als eigenständigen Layer laden.
- Einwohnerzahl und Durchschnittsalter als alternative thematische Einfärbungen anbieten.
- Legende und Transparenzregelung implementieren.
- Zellen anklickbar machen und Details, Quellen und Datenstand anzeigen.
- Hellen und dunklen Grundkartenstil ermöglichen.
- Build und Browser-Smoke-Test ausführen.

Ergebnis: Interaktiver, lokal nutzbarer Prototyp v0.1.

Geschätzter Aufwand: 3–5 Stunden.

## Meilenstein 3 – Datenanreicherung

Aufgaben:

- Weitere Zensus-Merkmale zu Alter, Haushalten, Familien und Wohnen importieren.
- Stadtteile und statistische Bezirke einbinden, soweit Lizenz und Verfügbarkeit geklärt sind.
- OSM-Gebäude, Grünflächen und Points of Interest aggregieren.
- Indikatorenregister und Datenquellenkatalog vervollständigen.
- Gebietsprofile und einfache Vergleiche vorbereiten.

Ergebnis: Thematisch erweiterter geodemografischer Atlas.

Für Osnabrück umgesetzt sind die amtlichen Alters-, Haushalts- und Familienmerkmale sowie der erweiterte Quellenkatalog. Die vier zusätzlichen Archive liefern folgende 100-m-Quelldaten. [Destatis – Zensus-2022-Gitterdaten](https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Bevoelkerung/Zensus2022/_publikationen.html)

| Datensatz | Quellzeilen in Osnabrück | Kartenebenen |
|---|---:|---|
| Alter in fünf Altersklassen | 4.138 | Fünf Klassen und Gesamtzahl |
| Durchschnittliche Haushaltsgröße | 3.705 | Personen pro Privathaushalt einschließlich Nebenwohnsitzen |
| Größe des privaten Haushalts | 3.699 | Sechs Größenklassen und Gesamtzahl |
| Typ der Kernfamilie nach Kindern | 3.355 | 13 Kernfamilientypen und Gesamtzahl |

Die Quellzeilen können je Kategorie ein Strichzeichen enthalten. Laut Destatis umfasst dieses Zeichen echte und durch Geheimhaltung auf null geänderte Werte. Die Karte unterscheidet Strichzeichen, fehlende Einträge und numerische Werte. Die 1.313 statistisch unsicheren Werte der durchschnittlichen Haushaltsgröße bleiben numerisch erhalten und werden gekennzeichnet. Die Gesamtzahlen stammen aus den jeweiligen Originalspalten. Wegen der Cell-Key-Methode können sie von der Summe der veröffentlichten Kategorien abweichen. Für eingetragene Lebenspartnerschaften mit jüngstem Kind ab 18 enthält die Quelle in Osnabrück ausschließlich Striche oder fehlende Einträge.

Die Pipeline liest jedes Archiv einmal ein und schreibt alle 30 Kartenindikatoren in die lange Faktentabelle. Der Webexport mit Schema 2 speichert fehlende Merkmale ohne Property und behält Qualitätskennzeichen für Striche und Unsicherheit. Die Browsertests prüfen Kartenwechsel, Farbgebung, Legenden, amtliche Werte in Zelldetails und den Quellenkatalog.

### Wohnen, Gebietsgrenzen und OpenStreetMap

- Vier weitere 100-m-Zensus-Ebenen decken Nettokaltmiete je Quadratmeter, Eigentümerquote, Leerstandsquote und Wohnfläche je Wohnung ab. In Osnabrück enthalten die Originaldateien dazu 2.746, 3.657, 3.697 und 3.699 Quellzeilen. Striche und Unsicherheitskennzeichen bleiben erhalten. [Destatis – Wohnungsmerkmale in Gitterzellen](https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Bevoelkerung/Zensus2022/_publikationen.html)
- Die amtlichen Layer 3 und 2 des städtischen ArcGIS-Diensts liefern 23 Stadtteile und 118 statistische Bezirke. Die Stadtteilnummer und der Bezirksschlüssel dienen als stabile Kennungen. Die Webgeometrien sind für die Anzeige leicht vereinfacht, räumliche Berechnungen verwenden die amtlichen Originalgrenzen in EPSG:3035. [Stadt Osnabrück – Verwaltungsgrenzen und statistische Bezirke](https://www.geoportal.de/info/a94aa93f-78fc-46a9-beb3-b886849e46bb)
- Der BBBike-Auszug vom 19. Dezember 2026 liefert 35.502 Gebäudeobjekte, 3.026 Grünflächenobjekte und 1.131 POIs innerhalb der Stadtgrenze. Das PBF wird lokal aufbereitet. PyOsmium setzt Flächen aus OSM-Ways und Multipolygonen zusammen. Grünflächen umfassen unter anderem Parks, Gärten, Wiesen und Wald. Sie können privat oder unzugänglich sein. Die POI-Auswahl umfasst Bildung und Betreuung, Gesundheit, Kultur, Gastronomie, Nahversorgung und Spielplätze. Erfasst werden getaggte Knoten und Flächen. Flächen-POIs erhalten einen Innenpunkt. Die Objektanzahl beschreibt OSM-Einträge, einschließlich separat gemappter Einträge für denselben Ort. [© OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright) · [BBBike – Stadtauszug Osnabrück](https://download.bbbike.org/osm/bbbike/Osnabrueck/)
- Rasterzellen werden je Gebietsebene über ihren Mittelpunkt höchstens einmal zugeordnet. 11.971 Mittelpunkte liegen in einer der amtlichen Geometrien je Ebene. Das Stadtgrenzraster enthält zusätzlich angeschnittene Randzellen mit Mittelpunkt außerhalb der Gebiete. Diese Zellen haben keine Gebietszuordnung. Zensusprofile zeigen Summen veröffentlichter Rasterzahlen und bei Durchschnittswerten oder Quoten den Median der verfügbaren Zellwerte. Die Angabe je Zeile nennt verfügbare, zugeordnete und statistisch unsichere Zellen. Ein Profilvergleich ist für zwei Gebiete derselben Ebene verfügbar.
- OSM-Gebäudezahlen und POIs werden über Innen- bzw. Kartenpunkte verteilt. Gebäudegrundflächen und Grünflächen werden mit den Zielgeometrien verschnitten. Die Vereinigung überlappender Teile verhindert Doppelzählung der Fläche. Zur weiteren Analyse liegen OSM-Geometrien und Rasterkennzahlen in separaten Parquet-Dateien vor. Der Webatlas lädt die OSM-Objekte erst beim Einschalten der jeweiligen Ebene.

Die Browserabnahme umfasst die vier Wohnungsebenen, alle drei OSM-Ebenen, einen POI-Klick, Stadtteil- und Bezirksprofile sowie den Vergleich auf beiden Gebietsebenen.

## Meilenstein 4 – Advanced Visualization

Aufgaben:

- deck.gl integrieren, sofern für die ausgewählten Layer nötig.
- Erste 3D-Visualisierung erstellen.
- Bivariate Karten mit eindeutigen Legenden implementieren.
- Kartenexport mit Quellenangabe und Datenstand ermöglichen.

Ergebnis: Erweiterte visuelle Analyse- und Storytelling-Funktionen.

Die drei Ansichten verwenden dasselbe amtliche 100-m-Raster. MapLibre zeichnet die interaktive 3D-Ansicht mit nativen `fill-extrusion`-Layern. Säulenhöhe und Bevölkerung verhalten sich linear mit 2 m je veröffentlichter Person. Nullwerte und unveröffentlichte Einwohnerzahlen erzeugen keine Säule. Die Farbe folgt dem gewählten Merkmal. Die Kameraregler ändern Neigung und Drehung; die Zellen bleiben abfragbar. [MapLibre Style Specification](https://maplibre.org/maplibre-style-spec/layers/#fill-extrusion)

Die bivariate Ansicht kombiniert zwei verschiedene Indikatoren. Für jeden Indikator bilden der zweite und dritte Grenzwert der bestehenden Farbskala drei feste Intervalle. Die Untergrenze einer Klasse ist eingeschlossen, die Obergrenze ist ausgeschlossen. Die neun Farben werden aus der X- und Y-Klasse bestimmt. Die Tabelle in der Legende und die Abbildung im Export verwenden dieselben Grenzen und Farben. Werte ohne eindeutige Zahl erscheinen grau. Numerische Werte mit dem amtlichen Unsicherheitsvermerk bleiben klassifizierbar. Der Vermerk ist weiterhin in den Zelldetails sichtbar.

Der PNG-Export übernimmt den aktuell gerenderten Kartenausschnitt einschließlich Perspektive und aktiver Geometrieebenen. Die eingebettete Beschriftung nennt Merkmale, Skalen, Zensusstichtag und Tabellenveröffentlichungen, außerdem Quellen und Lizenzen von sichtbaren Grenzen, Grundkarte und bei Bedarf den gesonderten Datenstand des OSM-Auszuges. Der Bildausschnitt richtet sich nach dem sichtbaren Kartenfenster.

Die Browserabnahme prüft Kamera und Zellabfrage in 3D, Kombination und Wechsel der bivariaten Klassen sowie echte PNG-Downloads mit Karteninhalt, Legende und Datumsangaben.

## Nachfolgender Ausbau

- Historische Zensus-Daten und vergleichbare Zeitstände integrieren.
- Geodemografische Clusteranalyse durchführen und validieren.
- Weitere Regionen als Konfiguration ergänzen.
- Raumbezogene Kachelung und PMTiles erproben.
- Bei Bedarf API, automatisierte Datenaktualisierung und Hosting ergänzen.

Dafür gibt es noch keine belastbare Aufwandsschätzung.

## Abnahmekriterien für Version 0.1

- [x] Projekt lässt sich anhand der README installieren und ausführen.
- [x] Originaldaten sind über Quellenmanifest und Downloadprozess nachvollziehbar.
- [x] Alle enthaltenen INSPIRE-Zell-IDs sind eindeutig und mit den Quelldaten kompatibel.
- [x] Echte Daten zu Einwohnerzahl und Durchschnittsalter stehen in der Karte bereit.
- [x] Legende, Merkmalswechsel, Zellinformationen und Transparenz funktionieren.
- [x] Fehlende und geheim gehaltene Werte sind von tatsächlichen Nullwerten unterscheidbar.
- [x] Quellen, Lizenz und Datenstand werden korrekt angezeigt.
- [x] Die Datenpipeline ist ohne manuelle Änderung der Rohdaten reproduzierbar.
- [x] Region und Quellen sind erweiterbar.
- [x] Datenvalidierung, Frontend-Build und Browser-Smoke-Test wurden erfolgreich ausgeführt.

Der verifizierte Stand ist im [Implementierungsprotokoll](Implementierung_v0.1.md) dokumentiert.

## Aufwand und Risiken

Die Schätzungen sind grobe Planungswerte für einen fokussierten Prototyp und wurden noch nicht durch tatsächliche Implementierung bestätigt. Externe Downloadprobleme, unklare Zell-ID-Schemata, technische Abhängigkeiten, Lizenzklärung oder aufwendigere Kartenstile können den Aufwand erhöhen. Ein erster Durchstich ist wichtiger als die vollständige Umsetzung aller späteren Funktionen.
