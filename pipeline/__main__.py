"""Run the locally configured regional Atlas pipeline."""

import argparse
from pathlib import Path
import sys

import yaml

from .export import write_spatial_web, write_web
from .grid import build_grid
from .history import acquire_history, add_comparison
from .ingestion import acquire
from .osm import read_osm
from .profiles import build_profiles, read_areas, write_spatial_mart
from .storage import write_mart
from .typology import fit_typology
from .zensus import load_observations


def read_yaml(path):
    return yaml.safe_load(path.read_text())


def run(root, region_id, offline=False):
    region = read_yaml(root / "config/regions" / f"{region_id}.yaml")
    if region["grid"] != {"crs": "EPSG:3035", "resolution_m": 100}:
        raise ValueError("Der Atlas erwartet ein 100-m-Raster in EPSG:3035.")
    census = read_yaml(root / "config/sources/zensus2022.yaml")
    raw = root / "data/raw"
    boundary_path, boundary_source = acquire(region["boundary"], raw, offline)
    grid, boundary = build_grid(boundary_path)
    sources, observations = {}, {}
    common_metadata = {key: census[key] for key in ("reference_date", "attribution", "license", "license_url")}
    for dataset, config in census["datasets"].items():
        path, source = acquire(config, raw, offline)
        dataset_values = load_observations(path, config, grid)
        metadata = {key: value for key, value in source.items() if key != "indicators"}
        for indicator, values in dataset_values.items():
            if indicator in sources:
                raise ValueError(f"Doppelte Indikator-ID: {indicator}")
            sources[indicator] = {
                **common_metadata, **metadata, **source["indicators"][indicator],
                "numeric_count": sum(value is not None for value, _ in values.values()),
            }
            observations[indicator] = values
        print(f"{dataset}: {len(next(iter(dataset_values.values()))):,} Quellzeilen")
    processed = root / "data/processed" / region_id
    historical = read_yaml(root / "config/sources/zensus2011.yaml")
    historical_sources, historical_values = acquire_history(historical, raw, grid, offline, sources)
    cells = write_mart(processed, grid, boundary, region, [
        (sources, observations), (historical_sources, historical_values),
    ])
    cells, comparison = add_comparison(cells, historical_sources, historical_values)
    catalog = {
        "schema_version": 2,
        "region": {key: region[key] for key in ("region_id", "name", "ags")},
        "bounds": boundary.to_crs(4326).total_bounds.tolist(),
        "cell_count": len(cells),
        "resolution_m": region["grid"]["resolution_m"],
        "indicators": sources,
        "boundary": boundary_source,
        "basemaps": read_yaml(root / "config/sources/openstreetmap.yaml"),
        "history": {"indicators": comparison, "methodology_url": historical["methodology_url"]},
    }
    output = root / "frontend/public/atlas"
    if "typology" in region:
        inputs = cells.merge(grid[["grid_id", "easting", "northing"]], on="grid_id", validate="one_to_one")
        assignments, typology = fit_typology(inputs, region["typology"], sources)
        assignments.assign(reference_date=census["reference_date"]).to_parquet(
            processed / "typology_assignments.parquet", index=False,
        )
        cells = cells.merge(assignments, on="grid_id", validate="one_to_one")
        catalog["typology"] = typology
        print(f"{len(typology['profiles'])} Gebietstypen, {typology['classified_cells']:,} klassifizierte Zellen")
    if "areas" in region and "osm" in region:
        areas, area_sources = {}, {}
        city_attribution = {key: boundary_source[key] for key in ("license", "license_url")}
        for level, config in region["areas"].items():
            path, source = acquire(config, raw, offline)
            areas[level] = read_areas(path, level, config, boundary)
            area_sources[level] = {**city_attribution, **source}
        path, osm_source = acquire(region["osm"], raw, offline)
        features, snapshot = read_osm(path, boundary)
        osm_source["snapshot"] = snapshot
        profiles = build_profiles(areas, cells, features)
        write_spatial_mart(processed, areas, cells, features, profiles, osm_source)
        write_spatial_web(output, areas, features, profiles)
        catalog["spatial"] = {"areas": area_sources, "osm": osm_source}
        print(f"{len(profiles)} Gebietsprofile; OSM: " + ", ".join(f"{key}={len(items)}" for key, items in features.items()))
    write_web(output, cells, boundary, catalog)
    print(f"{len(cells):,} Rasterzellen für {region['name']} exportiert.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["run"])
    parser.add_argument("--region", required=True, choices=sorted(
        path.stem for path in (Path(__file__).resolve().parents[1] / "config/regions").glob("*.yaml")
    ))
    parser.add_argument("--offline", action="store_true")
    args = parser.parse_args()
    try:
        run(Path(__file__).resolve().parents[1], args.region, args.offline)
    except (OSError, ValueError) as error:
        sys.exit(f"Pipelinefehler: {error}")


if __name__ == "__main__":
    main()
