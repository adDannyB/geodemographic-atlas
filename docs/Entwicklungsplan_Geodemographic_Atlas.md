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

- Historische Zensus-Daten und vergleichbare Zeitstände integrieren. Für Osnabrück umgesetzt.
- Geodemografische Clusteranalyse durchführen und validieren. Für Osnabrück umgesetzt.
- Weitere Regionen als Konfiguration ergänzen.
- Raumbezogene Kachelung und PMTiles erproben.
- Bei Bedarf API, automatisierte Datenaktualisierung und Hosting ergänzen.

Dafür gibt es noch keine belastbare Aufwandsschätzung.

### Historischer Zensusvergleich für Osnabrück

Der Vergleich verwendet die amtlichen 100-m-Archive **Einwohnerzahl je Hektar** und **Bevölkerung je Hektar** für den 9. Mai 2011 sowie die entsprechenden Zensus-2022-Tabellen für den 15. Mai 2022. Die alten Gitter-IDs werden auf die INSPIRE-Zell-ID in EPSG:3035 abgebildet. Der Import prüft die Zellmittelpunkte der Einwohnerdatei und die vollständige INSPIRE-ID der Altersdatei. Beide Stichtage verwenden dasselbe Stadtgrenzraster und dieselben ganz dargestellten Randzellen. [Destatis – Gitterdaten der Zensus 2011 und 2022](https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Bevoelkerung/Zensus2022/_publikationen.html)

| Merkmal | 2011 mit Zahlenwert | Mit Zahlenwert an beiden Stichtagen |
|---|---:|---:|
| Einwohnerzahl | 4.186 | 3.924 |
| Unter 18 Jahre | 2.890 | 2.380 |
| 18–29 Jahre | 2.827 | 2.257 |
| 30–49 Jahre | 3.504 | 2.955 |
| 50–64 Jahre | 3.232 | 2.832 |
| 65 Jahre und älter | 3.151 | 2.790 |

Die Altersklassen entsprechen dem amtlichen Merkmal `ALTER_KURZ` (Codes 1 bis 5). Die Karten vergleichen veröffentlichte absolute Personenzahlen. Die Differenz ist 2022 minus 2011 und wird nur für Zellen mit zwei numerischen Quellwerten berechnet. Die Einzelkarten verwenden dieselbe Skala für beide Jahre. Die Veränderungskarte hat symmetrische Farbklassen für Abnahmen und Zunahmen sowie eine eigene Klasse für null. Für das Durchschnittsalter ergibt sich aus den verfügbaren 2011er Altersklassen kein exakter 100-m-Wert.

Der 2011er Bevölkerungswert `-1` bedeutet „unbewohnt oder geheim zu halten“. Bei Altersangaben bewahrt die Pipeline das Qualitätskennzeichen und unterdrückt gesperrte Werte. Ein fehlender Kategorien-Eintrag erhält keine Schätzung. Die Darstellung hält auch das 2022er Strichzeichen getrennt. Das alte Datenangebot und die 2022er Veröffentlichung verwenden verschiedene Geheimhaltungsverfahren. Kleine Unterschiede können durch diesen Methodenwechsel beeinflusst sein. [Destatis – Vergleichbarkeit](https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Bevoelkerung/Zensus2022/Methoden/vergleichbarkeit.html) · [Destatis – Geheimhaltung](https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Bevoelkerung/Zensus2022/Methoden/geheimhaltung.html)

Die Faktentabelle speichert beide Originalstände mit getrennten Stichtagen und Prüfsummen. Der Webexport enthält zusätzlich die berechneten Differenzen und beide Qualitätsstatus. Der PNG-Export nennt beide Datensätze, Stichtage und die verwendete Skala.

### Geodemografische Typologie für Osnabrück

Die Typologie nutzt vier veröffentlichte Zensus-2022-Merkmale auf dem amtlichen 100-m-Raster. Einwohnerzahl beschreibt die Belegung der gleich großen Zellen, Durchschnittsalter die Altersstruktur, durchschnittliche Haushaltsgröße den Haushaltszuschnitt und mittlere Wohnfläche je Wohnung die Wohnstruktur. Die Einwohnerzahl wird mit `log1p` transformiert, um sehr hohe Zellwerte abzuschwächen. Alle vier Eingaben werden anschließend z-standardisiert und gleich gewichtet. Die Typen beschreiben Rasterzellen. [Destatis – Zensus-2022-Gitterdaten](https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Bevoelkerung/Zensus2022/_publikationen.html) · [scikit-learn – Clustering](https://scikit-learn.org/stable/modules/clustering)

Die Karte typisiert 2.652 von 12.445 Zellen. Für jede typisierte Zelle liegen alle vier Zahlenwerte und mindestens 20 veröffentlichte Einwohner vor. 1.469 Zellen fallen unter diese Mindestbesetzung. Bei weiteren 8.324 Zellen fehlen Zahlenwerte. Fehlende und unterdrückte Werte werden nicht imputiert. Numerische Werte mit amtlichem Unsicherheitsvermerk sind zulässig und im Profil sichtbar. Bei der Vorprüfung mit mindestens zehn Einwohnern sank beim vollständigen Ausschluss unsicherer Eingaben die Übereinstimmung der bevorzugten Lösung auf einen ARI von 0,514. Die Mindestbesetzung von 20 verringert diese Empfindlichkeit und schließt dünner besetzte Zellen von der Darstellung aus.

| Gebietstyp | Zellen | Einwohner | Durchschnittsalter in Jahren | Personen pro Haushalt | Wohnfläche je Wohnung in m² |
|---|---:|---:|---:|---:|---:|
| Größere Wohnungen · Weniger Einwohner | 1.389 | 33 | 45,26 | 2,22 | 113,42 |
| Kleinere Wohnungen · Mehr Einwohner | 1.263 | 71 | 40,22 | 1,74 | 74,19 |

Die Profilwerte sind Mediane der veröffentlichten Zellwerte. Die Namen leiten sich aus den zwei Merkmalen ab, bei denen der standardisierte Mittelpunkt des Typs am stärksten vom Mittel der typisierten Zellen abweicht. Die räumliche Lage fließt nicht in die Modellmerkmale ein.

**Modellprüfung.** Verglichen wurden K-Means-Modelle mit zwei bis sechs Clustern und festem Zufallsstart. Die Auswahl maximiert die Silhouette unter einer Mindestgröße von 7 % je Typ und einem räumlichen ARI-Median von mindestens 0,70. Für jeden von zwölf Holdouts wurden rund 20 % der 1-km-Blöcke zurückgehalten. Standardisierung und K-Means wurden auf den verbleibenden Blöcken neu angepasst. Der ARI misst die Übereinstimmung der Vorhersagen für zurückgehaltene Zellen mit deren Zuordnungen im Gesamtmodell. Die Zwei-Typen-Lösung hat eine Silhouette von 0,3054 und einen räumlichen ARI-Median von 0,9708. Das Minimum über die zwölf Holdouts beträgt 0,8738. Ein erneuter Fit auf 2.353 Zellen ohne Unsicherheitskennzeichen erreicht dort einen ARI von 0,8109. Trotz dieser Stabilität überlappen sich die Typen in ihren Merkmalen. Die Werte prüfen die interne Modellstabilität. [scikit-learn – Silhouette](https://scikit-learn.org/stable/modules/generated/sklearn.metrics.silhouette_score.html) · [scikit-learn – Adjusted Rand Index](https://scikit-learn.org/stable/modules/generated/sklearn.metrics.adjusted_rand_score.html)

Von 3.911 horizontalen und vertikalen Nachbarpaaren klassifizierter Zellen haben 76,9 % denselben Typ. Bei zufälliger Verteilung derselben Typengrößen wären 50,1 % zu erwarten. Die Zuordnungen stehen in `typology_assignments.parquet`, die Profile und Prüfwerte im Webkatalog. Der Browser zeigt die farbige Typologiekarte, hervorgehobene Typen, Zellprofile, Ausschlussgründe und einen PNG-Export mit Quellen.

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
