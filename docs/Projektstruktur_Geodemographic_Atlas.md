# Projektstruktur

Vorgeschlagener Name des GitHub-Repositorys: `geodemographic-atlas`.

## Verzeichnisstruktur

```text
geodemographic-atlas/
├── README.md
├── AGENTS.md
├── .gitignore
├── pyproject.toml
├── config/
│   ├── regions/
│   │   └── osnabrueck.yaml
│   └── sources/
│       ├── zensus2022.yaml
│       └── openstreetmap.yaml
├── data/
│   ├── raw/
│   ├── staging/
│   └── processed/
├── pipeline/
│   ├── __init__.py
│   ├── ingestion/
│   ├── grid/
│   ├── transformations/
│   ├── validation/
│   └── export/
├── analytics/
│   └── notebooks/
├── frontend/
│   ├── package.json
│   ├── src/
│   │   ├── components/
│   │   ├── layers/
│   │   ├── indicators/
│   │   └── visualizations/
│   └── public/
├── tests/
└── docs/
    ├── Zielbild_Prototyp_Geodemographic_Atlas.md
    ├── Datenquellen_Geodemographic_Atlas.md
    ├── Architektur_Geodemographic_Atlas.md
    ├── Technologie_Stack_Geodemographic_Atlas.md
    ├── Datenmodell_Geodemographic_Atlas.md
    ├── Projektstruktur_Geodemographic_Atlas.md
    ├── Visualisierungsmoeglichkeiten_Geodemographic_Atlas.md
    ├── Entwicklungsplan_Geodemographic_Atlas.md
    └── Projektstart_Geodemographic_Atlas.md
```

## Aufgaben der Verzeichnisse

| Pfad | Zweck |
|---|---|
| config/regions | Untersuchungsregionen, Grenzquellen, Zielauflösung |
| config/sources | Quellenkonfigurationen, Formate, Indikatoren und Metadaten |
| data/raw | Unverändert heruntergeladene Originaldaten |
| data/staging | Temporäre, normalisierte Zwischenstände |
| data/processed | Validierte Analyse- und Exportdaten |
| pipeline | Wiederverwendbare Import- und Verarbeitungsschritte |
| analytics | Unabhängige Analyse-Notebooks |
| frontend/src | Kartenanwendung und Visualisierungsmodule |
| frontend/public | Für den Browser bestimmte Exporte, keine vollständigen Rohdaten |
| tests | Automatisierte Tests, kleine Testdaten |
| docs | Fachliche und technische Projektdokumentation |

## Konfigurierbare Regionen

Beispiel für `config/regions/osnabrueck.yaml`:

```yaml
region_id: osnabrueck
name: Osnabrück
ags: "03404000"
grid:
  crs: EPSG:3035
  resolution_m: 100
boundary:
  source_id: stadt_osnabrueck_wfs
  selection: city_boundary
```

Dies ist eine vorgeschlagene Konfigurationsstruktur; genaue WFS-Layer und Parameter werden beim ersten Abruf geprüft.

## Git-Konventionen

- Code, Konfigurationen, Dokumentation, Lockfiles und kleine Test-Fixtures versionieren.
- Große Rohdaten, lokale Datenbanken, generierte Exporte und Abhängigkeiten über .gitignore ausschließen.
- Keine Zugangsdaten im Repository speichern.
- Datenquellen inklusive Lizenz, Zeitstand und Prüfsumme in versionierbaren Manifesten dokumentieren.
- README mit Installations- und Ausführungsanleitung pflegen.

## AGENTS.md

Die Datei soll KI-Coding-Agenten unter anderem folgende Vorgaben geben:

- Architekturgrenzen zwischen Datenpipeline und Visualisierung respektieren.
- Region und Datenquellen nicht fest im Code verankern.
- Keine fiktiven Daten als echte Beobachtungen darstellen.
- Fehlende Werte und Geheimhaltung korrekt behandeln.
- Änderungen an Quellen und Datenformaten dokumentieren.
- Nach Änderungen relevante Tests ausführen.
- Neue Infrastruktur nur bei begründetem Bedarf ergänzen.

Die vollständige Verzeichnisstruktur ist das Zielbild. Zu Beginn müssen nur die für den ersten Durchstich benötigten Module und Dateien angelegt werden.
