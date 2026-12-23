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

Wohnen, statistische Bezirke und Stadtteile, OSM-Merkmale sowie Gebietsprofile und Vergleiche bleiben im Ausbauplan offen.

Geschätzter Aufwand: 4–8 Stunden.

## Meilenstein 4 – Advanced Visualization

Aufgaben:

- deck.gl integrieren, sofern für die ausgewählten Layer nötig.
- Erste 3D-Visualisierung erstellen.
- Bivariate Karten mit eindeutigen Legenden implementieren.
- Kartenexport mit Quellenangabe und Datenstand ermöglichen.

Ergebnis: Erweiterte visuelle Analyse- und Storytelling-Funktionen.

Geschätzter Aufwand: 4–8 Stunden.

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
