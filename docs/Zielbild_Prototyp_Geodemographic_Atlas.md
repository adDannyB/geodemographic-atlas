# Zielbild für den ersten Prototyp

## GeoDemographic Atlas – Osnabrück (Version 0.1)

Ziel ist die Entwicklung eines interaktiven geodemografischen Atlas, der öffentliche Geodaten auf Basis des europaweit standardisierten INSPIRE-Rasters mit einer Kantenlänge von 100 Metern zusammenführt und visualisiert.

Als Pilotregion dient das Stadtgebiet Osnabrück. Mit einer Fläche von rund 120 km² umfasst es rechnerisch etwa 12.000 Rasterzellen, zuzüglich angeschnittener Randzellen. Die Architektur soll von Beginn an eine spätere Erweiterung auf andere Regionen und ganz Deutschland ermöglichen.

## Funktionsumfang

Der erste funktionsfähige Prototyp soll folgende Funktionen bieten:

- Interaktive OpenStreetMap-basierte Grundkarte mit Zoom und Navigation.
- Ein- und ausblendbares INSPIRE-Raster (100 × 100 m).
- Auswahl eines Merkmals zur Einfärbung der Rasterzellen.
- Dynamische Farblegende passend zum ausgewählten Merkmal.
- Klick auf eine Rasterzelle zur Anzeige aller verfügbaren Merkmale und ihrer Raster-ID.
- Einstellbare Transparenz der Datenebene.
- Anzeige der Datenquelle und des Erhebungszeitpunkts.
- Wechsel zwischen heller und dunkler Grundkarte.

## Datenebenen

Für den ersten technischen Durchstich werden drei Ebenen umgesetzt:

1. OpenStreetMap als kartografische Grundlage.
2. Einwohnerzahl je INSPIRE-Rasterzelle (Zensus 2022).
3. Durchschnittsalter je INSPIRE-Rasterzelle (Zensus 2022).

Darauf aufbauend sollen weitere öffentliche Daten integriert werden, insbesondere:

- Altersgruppen und Altersstruktur
- Haushaltsgröße und Haushaltsstruktur
- Familienstruktur
- Eigentümerquote
- Durchschnittliche Nettokaltmiete
- Wohnfläche

Fehlende oder aus Geheimhaltungsgründen nicht veröffentlichte Werte werden als solche gekennzeichnet und nicht als Null interpretiert.

## Gestaltung und Bedienung

Die Karte bildet den Mittelpunkt der Webanwendung. Eine kompakte Auswahl der verfügbaren Merkmale ermöglicht den Wechsel zwischen thematischen Kartenebenen. Ein Detailbereich zeigt die Daten der ausgewählten Rasterzelle.

Die Visualisierung soll sowohl die explorative Analyse als auch eine ästhetisch ansprechende Darstellung unterstützen. Als gestalterische Inspiration dient die Plattform [The New Science of Maps](https://www.thenewscienceofmaps.com/gallery-1) von Milán Janosov.

## Erweiterbarkeit

Der Prototyp soll kein technischer Wegwerfprototyp sein. Die Geodatenbeschaffung, Datenverarbeitung und Visualisierung werden deshalb voneinander getrennt. Die eindeutige INSPIRE-Raster-ID dient als gemeinsamer Schlüssel für die Integration weiterer Datenquellen.

Die Architektur soll perspektivisch folgende Erweiterungen unterstützen:

- Zusätzliche Regionen und bundesweite Abdeckung
- Weitere offene und kommerzielle Geodaten
- Dreidimensionale Bevölkerungslandschaften
- Bivariate Karten zur Kombination zweier Merkmale
- Geodemografische Gebietstypologien mittels Clusteranalyse
- Dot-Density-Maps auf Basis aggregierter Daten
- Historische Vergleiche, insbesondere Zensus 2011 und 2022
- Gebietsprofile und statistische Analysen
- Kartenexport und datenjournalistisches Storytelling

Diese Erweiterungen sind nicht Bestandteil des ersten MVP.

## Erfolgskriterien

Der erste Durchstich gilt als erfolgreich, wenn:

- das Stadtgebiet Osnabrück auf einer OSM-basierten Karte erkundet werden kann;
- das korrekt ausgerichtete 100-m-INSPIRE-Raster mit eindeutigen IDs angezeigt wird;
- echte Zensus-Daten zur Einwohnerzahl und zum Durchschnittsalter visualisiert werden;
- zwischen den beiden Merkmalen gewechselt werden kann;
- einzelne Rasterzellen interaktiv abgefragt werden können;
- die Datenaufbereitung reproduzierbar ist und weitere Merkmale ohne grundlegenden Architekturumbau ergänzt werden können.

## Quellen

- [OpenStreetMap](https://www.openstreetmap.org/)
- [Destatis – Zensus 2022, Gitterdaten](https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Bevoelkerung/Zensus2022/_publikationen.html)
- [BKG – GeoGitter INSPIRE](https://gdz.bkg.bund.de/index.php/default/open-data/geographische-gitter-fur-deutschland-in-lambert-projektion-geogitter-inspire.html)
- [Stadt Osnabrück – WFS Verwaltungsgrenzen](https://www.geoportal.de/info/a94aa93f-78fc-46a9-beb3-b886849e46bb)
- [Statistikportal – Stadt Osnabrück](https://www.statistikportal.de/de/gemeindeverzeichnis/03404000)
