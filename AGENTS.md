# GeoDemographic Atlas

- Halte Quellenabruf, räumliche Verarbeitung, analytisches Modell, Webexport und Darstellung getrennt. Das Frontend liest den versionierten statischen Export.
- Konfiguriere Regionen und Quellen unter `config/`. Bewahre Originaldateien unverändert und lokal auf. Dokumentiere Version, Abruf, Lizenz und Prüfsumme der verwendeten Quellen.
- Verwende das 100-m-INSPIRE-Gitter in EPSG:3035 mit der Südwestecke als ID-Referenz. Behalte ganze Geometrien und IDs bei und führe positive Flächenüberschneidungen getrennt. Flächenanteile sind keine Einwohneranteile.
- Erhalte veröffentlichte Werte und ihre Qualitätskennzeichen. Trenne Nullwerte, fehlende Einträge und ausdrücklich geheim gehaltene Werte. Synthetische Daten gehören ausschließlich in gekennzeichnete Tests.
- Halte Analysegeometrien als GeoParquet und Webgeometrien als GeoJSON mit Längengrad vor Breitengrad vor. Nutze fachliche Schlüssel mit Indikator, Datenstand und Quellrelease für Beobachtungen.
- Versioniere Code, Konfiguration, kleine Testdaten, Lockfiles und Dokumentation. Halte Rohdaten, abgeleitete Datensätze, lokale Abhängigkeiten und Build-Ausgaben aus Git heraus.
- Prüfe bei Änderungen an der Pipeline pytest und einen vollständigen Lauf mit Originaldaten. Prüfe bei Kartenänderungen Build und Browser einschließlich Rasterinteraktion und Grundkartenabruf.
