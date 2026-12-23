# Spätere Visualisierungsmöglichkeiten

## Gestalterische Referenz

Die Arbeiten von Milán Janosov auf [The New Science of Maps](https://www.thenewscienceofmaps.com/gallery-1) dienen als Inspiration. Ziel ist eine eigenständige Visualisierung, die analytische Aussagekraft mit anspruchsvoller kartografischer Gestaltung verbindet.

## 1. Thematische Rasterkarten

- Farbe je Rasterzelle entsprechend einem ausgewählten Indikator.
- Sequentielle Skalen für geordnete Werte, divergierende Skalen für Abweichungen um einen definierten Referenzwert.
- Dynamische Legenden und Transparenzregelung.
- Detailansicht auf Zellebene.

Beispiele: Einwohnerzahl, Durchschnittsalter, Eigentümerquote, Mietniveau. Diese Darstellung ist bereits Bestandteil des MVP.

## 2. Dreidimensionale Bevölkerungslandschaften

- Höhe: absolute Einwohnerzahl bzw. Dichte einer gleich großen Rasterzelle.
- Farbe: zweites Merkmal, beispielsweise Durchschnittsalter.
- Frei navigierbare Perspektive; optionaler Wechsel zur 2D-Ansicht.
- Umsetzung perspektivisch beispielsweise mit deck.gl.

Die Darstellung soll eine erkennbare Höhenskala und Legende besitzen. Perspektivische Verdeckung kann den Vergleich erschweren; 3D ersetzt deshalb keine analytische 2D-Karte.

## 3. Bivariate Karten

Zwei Merkmale werden über eine kombinierte Farbskala visualisiert.

Mögliche Kombinationen:

- Bevölkerungsdichte und Durchschnittsalter
- Eigentümerquote und Familienanteil
- Nettokaltmiete und Wohnfläche
- Bevölkerungsentwicklung und Altersstruktur

Eine zweidimensionale Legende muss die Bedeutung aller Farbkombinationen erklären. Eine einfache 3×3-Klassifikation bietet einen ersten Ansatz; Schwellenwerte und ihre Berechnung sind offenzulegen.

## 4. Geodemografische Mosaike

Eine Clusteranalyse auf standardisierten Strukturmerkmalen könnte eigene Gebietstypologien erzeugen. Jede Rasterzelle erhält eine Farbe gemäß ihrer Clusterzugehörigkeit.

Illustrative Typen:

- Junge urbane Singlequartiere
- Verdichtete Mietwohnquartiere
- Suburbane Familienwohngebiete
- Alternde Einfamilienhausgebiete

Feature-Auswahl, fehlende Werte, Clusterstabilität, räumliche Muster und fachliche Interpretierbarkeit müssen geprüft werden. Die resultierenden Gebietstypen sind keine individuell erhobenen Milieus und erlauben keine verlässlichen Aussagen über einzelne Bewohner.

## 5. Dot-Density-Maps

Synthetische Punkte vermitteln die räumliche Verteilung aggregierter Bevölkerungsgruppen. Ein Punkt kann je nach Maßstab mehrere Personen repräsentieren.

- Farbliche Unterscheidung ausgewählter Alters- oder Haushaltsgruppen.
- Reproduzierbare Platzierung innerhalb der Rasterzelle.
- Optionaler Bezug zur bebauten Fläche als Modellannahme.

Die Punkte dürfen nicht als reale individuelle Wohnorte interpretiert werden. Skala und synthetische Erzeugung müssen sichtbar erläutert werden.

## 6. Demografischer Zeitvergleich

Vergleich der Zensusjahre 2011 und 2022 anhand kompatibler Merkmale:

- Bevölkerungswachstum und -rückgang
- Verjüngung und Alterung
- Veränderung von Haushaltsstrukturen
- Siedlungsentwicklung

Darstellungsoptionen: Differenzkarten, synchronisierte Karten, Umschalter oder Zeitregler. Unterschiedliche Definitionen, Erhebungsmethoden, Geheimhaltung und fehlende Werte sind zu berücksichtigen. Keine scheinbar jährlichen Messwerte aus zwei Stichtagen interpolieren, ohne sie explizit als modelliert zu markieren.

## 7. Gebietsprofile und Exploration

- Auswahl einzelner Zellen, Stadtteile oder frei gezeichneter Gebiete
- Vergleich von Gebieten mit dem jeweiligen Stadt- oder Bundesdurchschnitt
- Altersverteilungen, Haushaltsprofile und weitere statistische Diagramme
- Kartenexport mit Legende, Datenstand, Quelle und Lizenz
- Optional datengetriebene Storytelling-Ansichten

Gebietsaggregate benötigen geeignete Nenner, Gewichtungen und Regeln für Randzellen.

## Priorisierung

| Darstellung | Phase |
|---|---|
| Interaktive 2D-Rasterkarte | MVP |
| Gebietsprofile | Ausbau 1 |
| 3D und bivariate Karten | Ausbau 1 |
| Historische Vergleiche | Ausbau 2 |
| Dot-Density-Maps | Ausbau 2 |
| Geodemografische Typologie | Ausbau 2 |
| Storytelling und erweiterter Export | Ausbau 2 |

Die Ausprägungen und Reihenfolge sind Vorschläge. Eine klare, wahrnehmungsgerechte Darstellung mit nachvollziehbaren Daten bleibt wichtiger als spektakuläre Effekte.
