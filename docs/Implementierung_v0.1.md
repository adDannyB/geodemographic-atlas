# Implementierung und Abnahme der Version 0.1

## Meilensteine

| Meilenstein | Prüfergebnis |
|---|---|
| Entwicklungsumgebung und Quellen | Projektlokale Abhängigkeiten installiert. Destatis-ZIPs, Excel-Begleitdokumente, CSV-Köpfe und städtischer Layer geprüft. |
| Geodaten und Datenhaltung | 12.445 eindeutige Zellen. Je 4.138 veröffentlichte Beobachtungen. GeoParquet, Regionszuordnung, Faktentabelle und statischer Webexport erzeugt. |
| Kartenanwendung | Beide Indikatoren, Auswahl und Darstellungseinstellungen umgesetzt. Produktionsbuild erstellt. |
| Abnahme | 11 pytest-Tests bestanden. Der frische Online-Import und die Offline-Wiederholung erzeugten identische Geodaten. 3 Playwright-Tests bestanden für Bedienung, echte OSM-Kacheln, Grundkartenausfall und einen mobilen Viewport. |

## Quellen und Entscheidungen

- Die fachliche P0-Liste umfasst weitere Zensus-Merkmale. Für 0.1 bestimmen Zielbild und Arbeitsauftrag den Umfang mit Einwohnerzahl und Durchschnittsalter.
- Die Zensus-Tabelle zur Einwohnerzahl verwendet im tatsächlichen CSV-Kopf `Einwohner`, obwohl die Begleitdatei die Spalte als `Bevoelkerungszahl` beschreibt. Die Alterstabelle verwendet `Durchschnittsalter` und das Zusatzfeld `werterlaeuternde_Zeichen`. Der Import liest die 100-m-Mitglieder direkt aus den ZIPs als UTF-8 mit optionalem BOM und Semikolon. Dezimalstellen bleiben erhalten. Die ZIP-Dateien enthalten je eine Datensatzbeschreibung als XLSX. [Destatis – Gitterdaten](https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Bevoelkerung/Zensus2022/_publikationen.html)
- Die Excel-Beschreibungen bestätigen das INSPIRE-Schema `CRS3035RES100mN<northing>E<easting>` mit Südwestecke. Die CSV-Mittelpunkte liegen davon jeweils 50 m nach Osten und Norden. Die Pipeline erzeugt die amtlich ausgerichteten Zellen aus diesen Regeln und gleicht IDs und Mittelpunkte mit den Quelldaten ab. [BKG – GeoGitter INSPIRE](https://gdz.bkg.bund.de/index.php/default/open-data/geographische-gitter-fur-deutschland-in-lambert-projektion-geogitter-inspire.html)
- Die Stadtgrenze kommt als GeoJSON in EPSG:4326 über Layer 4 des ArcGIS-REST-Diensts, der auch dem dokumentierten WFS zugrunde liegt. Der Dienst liefert ein Polygon. Der konfigurierte Schnappschuss wurde am 23. Dezember 2026 abgerufen. Der räumliche Schnitt erfolgt in EPSG:3035. Erst der Webexport verwendet EPSG:4326 mit GeoJSON-Achsenfolge Längengrad, Breitengrad. [Stadt Osnabrück – Verwaltungsgrenzen](https://www.geoportal.de/info/a94aa93f-78fc-46a9-beb3-b886849e46bb)
- Positive Flächenüberdeckung entscheidet über die Auswahl. Randzellen behalten ihre Geometrie, ID und Zensuswerte. Die Verknüpfungstabelle speichert den Flächenanteil. Die Summe sichtbarer Zellwerte ist fachlich kein amtlicher Gemeindewert.
- Zellen ohne Zeile bleiben `missing`, da die Quelle dafür sowohl Nichtbelegung als auch Geheimhaltung als möglichen Grund nennt. `KLAMMERN` wird als `uncertain` mit dem veröffentlichten Zahlenwert übernommen. Ein explizites numerisches `0` bleibt ein Wert. Das dokumentierte Strichzeichen steht separat für „genau null oder auf null geändert“. Die geprüften 100-m-CSV-Dateien enthielten keine Strichzeichen und keine expliziten Nullwerte. Die App kann ausdrücklich geheim gehaltene Werte kennzeichnen, sobald eine Quelle dafür einen eindeutigen Code liefert.
- Die Tags und Geometrien für die Grundkarte kommen über OpenFreeMap. Positron und Dark laden ohne Anwendungsschlüssel. Die Karte hält thematische Geometrien und OSM-Kontext getrennt. Den visuellen Schwerpunkt bilden feste, je Merkmal definierte Farbklassen, eine zurückhaltende Grundkarte und eine kompakte Bedienfläche. [OpenFreeMap – Quick Start](https://openfreemap.org/quick_start/) · [The New Science of Maps](https://www.thenewscienceofmaps.com/gallery-1)
- Der Webexport enthält je Zelle Geometrie, Zell-ID, Flächenanteil, Werte und Status. DuckDB leitet die breite Ansicht aus dem langen Faktenmodell ab. Die Konfiguration unterstützt weitere 100-m-Regionen mit passender GeoJSON-Grenze. Der statische Webexport enthält jeweils die zuletzt aufbereitete Region. Das reicht für den lokalen Durchstich und lässt spätere Visualisierungen denselben Datenvertrag verwenden.

## Betrieb und Grenzen

Die Quellenkonfiguration fixiert den verifizierten Stand über SHA-256. Ändert ein Anbieter eine Datei, muss der neue Stand geprüft und die Konfiguration bewusst aktualisiert werden. Der vorhandene Cache bleibt für den Offline-Lauf verwendbar. Die Anwendung benötigt für die Grundkarte eine Internetverbindung. Bei einem fehlgeschlagenen Stilabruf erscheinen Zensusflächen und Stadtgrenze auf neutralem Hintergrund.

Der GeoJSON-Zellexport umfasst rund 4,6 MiB vor HTTP-Kompression. Bei einer späteren bundesweiten Darstellung sind bedarfsgeladene Kacheln erforderlich.

Der Vite-Build meldet Hinweise zur Größe der MapLibre-Bundles und zu den React-Direktiven in der Icon-Bibliothek. Der Build ist erfolgreich. Der separate MapLibre-Worker wird explizit als Vite-Asset gebündelt.
