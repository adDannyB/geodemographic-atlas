"""Read the documented Census 2011 legacy grid and derive paired observations."""

import csv
from zipfile import ZipFile

import pandas as pd

from .ingestion import acquire
from .zensus import decode_value

POPULATION_HEADER = b"Gitter_ID_100m;x_mp_100m;y_mp_100m;Einwohner"
CATEGORY_HEADER = b"Gitter_ID_100m;Gitter_ID_100m_neu;Merkmal;Auspraegung_Code;Auspraegung_Text;Anzahl;Anzahl_q"


def load_history(path, source, grid):
    legacy = {
        f"100mN{row.northing // 100}E{row.easting // 100}".encode("ascii"): row
        for row in grid[["grid_id", "easting", "northing"]].itertuples(index=False)
    }
    is_population = source["format"] == "population"
    indicators = source["indicators"]
    by_code = {str(item["code"]): key for key, item in indicators.items()} if not is_population else {}
    selected = {key: {} for key in indicators}
    with ZipFile(path) as archive, archive.open(source["member"]) as stream:
        header = stream.readline().rstrip(b"\r\n")
        if header != (POPULATION_HEADER if is_population else CATEGORY_HEADER):
            raise ValueError(f"Unerwartetes CSV-Schema des Zensus 2011: {header!r}")
        # Filter the compressed national CSV stream before decoding the regional rows.
        for line in stream:
            cell = legacy.get(line[:line.find(b";")])
            if cell is None:
                continue
            fields = next(csv.reader([line.decode("latin-1")], delimiter=";"))
            if is_population:
                _, east, north, raw = fields
                if (int(east), int(north)) != (cell.easting + 50, cell.northing + 50):
                    raise ValueError(f"Mittelpunkt und Raster-ID widersprechen sich: {cell.grid_id}")
                indicator = next(iter(indicators))
                value = (None, "uninhabited_or_suppressed") if raw == "-1" else decode_value(raw, "", True)
            else:
                _, canonical, category, code, _, raw, quality = fields
                if category.strip() != source["category"]:
                    continue
                if canonical != cell.grid_id:
                    raise ValueError(f"Alte und neue Raster-ID widersprechen sich: {cell.grid_id}")
                indicator = by_code[code]
                if quality not in ("0", "1", "2"):
                    raise ValueError(f"Unbekanntes Qualitätskennzeichen des Zensus 2011: {quality!r}")
                value = (None, "suppressed") if quality == "2" else decode_value(
                    raw, "KLAMMERN" if quality == "1" else "", True,
                )
            if cell.grid_id in selected[indicator]:
                raise ValueError(f"Doppelte Beobachtung 2011: {cell.grid_id}, {indicator}")
            selected[indicator][cell.grid_id] = value
    if not any(selected.values()):
        raise ValueError(f"Keine räumlich passenden Beobachtungen in {path.name}")
    return selected


def acquire_history(config, cache, grid, offline, current_sources):
    sources, observations = {}, {}
    shared = {key: config[key] for key in ("reference_date", "attribution", "license", "license_url")}
    for dataset, entry in config["datasets"].items():
        path, source = acquire(entry, cache, offline)
        values = load_history(path, entry, grid)
        metadata = {key: item for key, item in source.items() if key != "indicators"}
        for indicator, rows in values.items():
            if indicator not in current_sources or indicator in sources:
                raise ValueError(f"Nicht eindeutiger Vergleichsindikator: {indicator}")
            sources[indicator] = {**shared, **metadata, **source["indicators"][indicator]}
            observations[indicator] = rows
        print(f"{dataset}: {sum(map(len, values.values())):,} Beobachtungen")
    return sources, observations


def add_comparison(cells, historical_sources, historical_values):
    summary = {}
    derived = {}
    for indicator, source in historical_sources.items():
        historical = historical_values[indicator]
        old = pd.Series(
            (historical.get(cell, (None, "missing"))[0] for cell in cells.grid_id),
            index=cells.index, dtype="float64",
        )
        flags = cells.grid_id.map({cell: status for cell, (_, status) in historical.items()}).fillna("missing")
        difference = cells[indicator] - old
        derived[f"historical_{indicator}"] = old
        derived[f"historical_{indicator}_status"] = flags
        derived[f"change_{indicator}"] = difference
        summary[indicator] = {
            "historical": source,
            "historical_count": int(old.count()),
            "paired_count": int(difference.count()),
        }
    return cells.join(pd.DataFrame(derived, index=cells.index)), summary
