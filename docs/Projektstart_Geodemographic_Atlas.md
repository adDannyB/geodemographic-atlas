# Wie ich konkret starten würde

## 1. Vorgehen

Kein umfangreiches Product Backlog, noch kein API-Server und keine Cloud-Infrastruktur. Zunächst soll ein vollständiger vertikaler Durchstich entstehen, der mit echten öffentlich verfügbaren Bevölkerungsdaten eine interaktive Karte von Osnabrück ermöglicht.

Der erste Durchstich umfasst bewusst nur:

1. OpenStreetMap als Grundkarte.
2. INSPIRE-Raster mit Einwohnerzahl je Rasterzelle.
3. Durchschnittsalter je Rasterzelle.

Weitere Merkmale nutzen anschließend die dabei geschaffene Infrastruktur.

## 2. Vorbereitung

- Ein leeres GitHub-Repository `geodemographic-atlas` anlegen oder zunächst lokal mit Git initialisieren.
- Die neun Markdown-Dokumente im Ordner docs/ ablegen.
- README und AGENTS.md anlegen.
- Python und Node.js prüfen und Abhängigkeiten projektlokal installieren.
- Die Region Osnabrück als Konfiguration anlegen; AGS 03404000.

Es sind zunächst keine Bezahlkonten oder Cloud-Zugangsdaten erforderlich. Ein GitHub-Repository kann optional später mit dem lokalen Projekt verbunden werden.

## 3. Erste Pipeline implementieren

- Amtliche Stadtgrenze beziehen und nach EPSG:3035 transformieren.
- Die tatsächliche INSPIRE-Ausrichtung und das ID-Schema anhand der BKG-Spezifikation und Zensus-Beispieldaten prüfen.
- Alle Rasterzellen mit positiver Flächenüberschneidung zum Stadtgebiet ermitteln; Randzellen markieren.
- Zensus-2022-ZIP-Dateien für Einwohnerzahl und Durchschnittsalter herunterladen.
- CSV-Schema und Sonderwerte anhand der jeweiligen Datensatzbeschreibung verifizieren.
- Die 100-m-Daten für Osnabrück selektieren und anhand der Raster-ID verbinden.
- Datenqualität und Übereinstimmung der IDs prüfen; Abweichungen und fehlende Werte protokollieren.
- GeoParquet und GeoJSON in WGS84 für den Browser erzeugen.
- Metadaten für die beiden Indikatoren exportieren.

Die Netzabrufe werden beim tatsächlichen Implementieren getestet; Anbieterlinks und Datenschemata können sich ändern.

## 4. Erste Webanwendung implementieren

- React, TypeScript, Vite und MapLibre aufsetzen.
- Eine zulässige OSM-basierte Grundkarte für Osnabrück einbinden.
- GeoJSON-Layer anzeigen und per Indikator einfärben.
- Zwischen Einwohnerzahl und Durchschnittsalter wechseln.
- Raster-ID, Wert, Einheit, Quelle und Datenstand beim Anklicken anzeigen.
- Einstellbare Transparenz, Legende und Rastergrenzen ergänzen.
- Helle und dunkle Kartenstile umsetzen.
- Lokal starten und die Funktionen im Browser prüfen.

## 5. Vorgeschlagene Bedienoberfläche für die Entwicklung

Nach Einrichtung sollen wenige dokumentierte Befehle genügen. Beispiel für die angestrebte Schnittstelle (noch nicht implementiert):

```bash
python -m pipeline run --region osnabrueck
cd frontend
npm ci
npm run dev
```

Die tatsächlichen Installations- und Startbefehle werden während der Implementierung festgelegt und in der README dokumentiert. Datenbeschaffung soll getrennt von der Webanwendung und bei bereits vorhandenen Rohdaten möglichst offline wiederholbar sein.

## 6. Erster Arbeitsauftrag für einen Coding-Agenten

> Erstelle das lokale Projekt geodemographic-atlas anhand der Dokumentation unter docs/. Implementiere zunächst ausschließlich den vollständigen Durchstich für Osnabrück mit einer OpenStreetMap-basierten Grundkarte, einem korrekt ausgerichteten 100-m-INSPIRE-Raster sowie den echten Zensus-2022-Daten zur Einwohnerzahl und zum Durchschnittsalter. Trenne Datenbeschaffung, Verarbeitung, Datenhaltung und Frontend. Nutze Python, GeoParquet/DuckDB, React, TypeScript und MapLibre. Verifiziere die tatsächlichen Quellen, Datenschemata, Projektionen und Raster-IDs vor der Verarbeitung. Verwende keine erfundenen Daten als Ersatz für nicht erreichbare Quellen. Implementiere Tests, dokumentiere offene Probleme und führe Installation, Pipeline, Build und einen funktionalen Browser-Test aus. Halte die Region konfigurierbar und verzichte im MVP auf unnötige Server und Cloud-Infrastruktur.

## 7. Definition of Done

Der erste Durchstich ist fertig, wenn die Nutzer echten Einwohner- und Alterswerten auf der Karte Osnabrücks begegnen, zwischen ihnen umschalten und Rasterzellen anklicken können. Die Datenherkunft ist sichtbar, die Pipeline reproduzierbar und der Code für weitere Quellen und Regionen vorbereitet.

Erst nach dieser Abnahme erweitert das Projekt systematisch die Datenbasis und die Visualisierungsmöglichkeiten.
