# Das Datenmodell

## Zielsetzung

Eine zentrale, stabile geografische Dimension verbindet unabhängige Datenquellen und mehrere Beobachtungszeitpunkte. Das analytische Datenmodell ist von der Darstellung im Browser entkoppelt.

## 1. Geografische Referenzdimension

### dim_grid

| Feld | Typ | Bedeutung |
|---|---|---|
| grid_id | STRING (PK) | Offizielle INSPIRE-Zell-ID |
| resolution_m | INTEGER | Kantenlänge (zunächst 100 m) |
| easting | INTEGER | Ostwert der Südwestecke in EPSG:3035 |
| northing | INTEGER | Nordwert der Südwestecke in EPSG:3035 |
| geometry | GEOMETRY | Unverändertes Rasterpolygon |
| centroid | GEOMETRY | Mittelpunkt |
| parent_grid_id | STRING, nullable | Übergeordnete Rasterzelle, z. B. 1 km |

Die CRS-Informationen sind in den Geodatenmetadaten festzuhalten. Die Zell-ID wird anhand der offiziellen Spezifikation und der gelieferten Zensus-IDs geprüft; Koordinaten eines Zellmittelpunkts dürfen nicht mit denen der Südwestecke verwechselt werden.

### dim_region und bridge_grid_region

`dim_region` enthält konfigurierbare Untersuchungsgebiete mit Kennung, Typ, Name, Grenzstand und Geometrie.

`bridge_grid_region` ordnet Rasterzellen einem oder mehreren Gebieten zu. Sie enthält die Schlüssel grid_id und region_id, den Grenzstand und optional den Flächenanteil der Rasterzelle im Gebiet. Eine Zelle kann mehreren Gebieten zugeordnet werden. Flächenanteile sind keine Einwohneranteile.

## 2. Fachliche Faktentabellen

| Tabelle (logisch) | Inhalte |
|---|---|
| fact_population | Einwohner, Durchschnittsalter, Altersgruppen |
| fact_households | Haushaltsgrößen, Familienstruktur, Lebensformen |
| fact_housing | Miete, Eigentümerquote, Wohnfläche |
| fact_buildings | Gebäudebestand, Grundflächenanteile |
| fact_poi | Anzahl von Einrichtungen je Kategorie |
| fact_infrastructure | Breitband- und Mobilfunkversorgung |

Für wiederholte Beobachtungen ist grid_id allein nicht eindeutig. Der fachliche Schlüssel berücksichtigt zusätzlich Indikator, Datenstand, Quelle und gegebenenfalls Kategorie. Neue Zeitstände werden nicht durch Überschreiben alter Beobachtungen gespeichert.

### Empfohlene physische Speicherung für das MVP

Statt sofort viele unterschiedlich strukturierte Tabellen zu implementieren, kann zunächst eine einheitliche lange Faktentabelle verwendet werden. Die fachlichen Tabellen oben können daraus später als Views entstehen.

| Feld | Typ | Bedeutung |
|---|---|---|
| grid_id | STRING (FK) | Raumbezug |
| indicator_id | STRING (FK) | Eindeutiges Merkmal, ggf. inklusive Kategorie |
| source_release_id | STRING (FK) | Konkreter Datenstand einer Quelle |
| reference_date | DATE | Bezugsstichtag bzw. normalisierter Periodenbezug |
| value | DOUBLE, nullable | Numerischer Wert |
| numerator | DOUBLE, nullable | Optionaler Zähler für korrekte Aggregation |
| denominator | DOUBLE, nullable | Optionaler Nenner |
| quality_status | STRING | z. B. valid, missing, suppressed, not_applicable |
| methodology | STRING, nullable | z. B. original_grid, spatial_join, modeled |

Zusammengesetzter eindeutiger Schlüssel: grid_id, indicator_id, source_release_id, reference_date. Falls nötig werden weitere Dimensionen ergänzt.

## 3. Metadaten

### dim_indicator

- indicator_id: stabile technische Kennung
- label: Anzeigename
- category: Themenbereich
- definition: fachliche Merkmalsdefinition
- unit: Einheit
- population_base: Grundgesamtheit
- aggregation_method: z. B. Summe, gewichteter Mittelwert oder nicht aggregierbar
- display_precision: gewünschte Anzeigegenauigkeit
- color_scale: geeignete Farbskala

### dim_data_source und dim_source_release

Die Datenquelle hält Anbieter, Produktname, Bezugslink, Lizenz und Namensnennung fest. Der Release beschreibt eine konkrete Version einschließlich Erhebungszeitpunkt, Abrufdatum, Dateiprüfsumme, ursprünglicher räumlicher Auflösung und Verarbeitungsstand.

## 4. View und Export für das Frontend

Die Anwendung nutzt eine breite, denormalisierte View mit einem Datensatz pro Rasterzelle für die ausgewählten Datenstände. GeoJSON enthält die Geometrie in WGS84 und kompakte Properties, zum Beispiel:

```json
{
  "grid_id": "BEISPIEL_ID",
  "population": 184,
  "average_age": 38.4,
  "population_status": "valid",
  "average_age_status": "valid"
}
```

Die Werte sind rein illustrativ. Der separate Indikatorenkatalog beschreibt Einheiten, Quelle, Zeitraum und Darstellungsregeln.

## 5. Qualitäts- und Aggregationsregeln

- Fehlende oder geheim gehaltene Werte sind nicht gleich null.
- Einwohnerzahlen sind grundsätzlich additiv; Geheimhaltung und Randzellen können jedoch Abweichungen zur amtlichen Gebietsstatistik verursachen.
- Durchschnittsalter sind mit der passenden Personenzahl zu gewichten, sofern verfügbar.
- Haushaltsanteile und Bevölkerungsanteile haben unterschiedliche Grundgesamtheiten.
- Quoten möglichst aus kompatiblen Zählern und Nennern berechnen; nicht ungewichtet mitteln.
- Eine Kombination marginaler Verteilungen liefert keine gemeinsame Alters- und Milieuverteilung.
- Modellierte Daten von amtlich erhobenen Daten unterscheiden.
- Wertbereiche, Dubletten, Referenzintegrität und gültige Geometrien automatisiert prüfen.
- Daten aus größeren Rasterzellen nicht als originär hochauflösende Werte ausgeben.

## 6. Umsetzung in Version 0.1

Zunächst werden dim_grid, eine Regionszuordnung, die Quellen- und Indikatormetadaten sowie Beobachtungen für Einwohnerzahl und Durchschnittsalter umgesetzt. Mehrere Datenstände und neue Merkmale sollen ohne Schemaänderung am Rasterkern möglich sein. Das vollständige Modell wird schrittweise erweitert.
