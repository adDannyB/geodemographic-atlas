"""Run the locally configured regional Atlas pipeline."""

import argparse
from pathlib import Path
import sys

import yaml

from .export import write_web
from .grid import build_grid
from .ingestion import acquire
from .storage import write_mart
from .zensus import load_observations


def read_yaml(path):
    return yaml.safe_load(path.read_text())


def run(root, region_id, offline=False):
    region = read_yaml(root / "config/regions" / f"{region_id}.yaml")
    if region["grid"] != {"crs": "EPSG:3035", "resolution_m": 100}:
        raise ValueError("Version 0.1 erwartet ein 100-m-Raster in EPSG:3035.")
    census = read_yaml(root / "config/sources/zensus2022.yaml")
    raw = root / "data/raw"
    boundary_path, boundary_source = acquire(region["boundary"], raw, offline)
    grid, boundary = build_grid(boundary_path)
    sources, observations = {}, {}
    for indicator, config in census["indicators"].items():
        path, source = acquire(config, raw, offline)
        sources[indicator] = {
            **source, **{key: census[key] for key in ("reference_date", "attribution", "license", "license_url")},
        }
        observations[indicator] = load_observations(path, config, grid)
        print(f"{indicator}: {len(observations[indicator]):,} Beobachtungen")
    processed = root / "data/processed" / region_id
    cells = write_mart(processed, grid, boundary, region, sources, observations, census["reference_date"])
    catalog = {
        "schema_version": 1,
        "region": {key: region[key] for key in ("region_id", "name", "ags")},
        "bounds": boundary.to_crs(4326).total_bounds.tolist(),
        "cell_count": len(cells),
        "resolution_m": region["grid"]["resolution_m"],
        "indicators": sources,
        "boundary": boundary_source,
        "basemaps": read_yaml(root / "config/sources/openstreetmap.yaml"),
    }
    write_web(root / "frontend/public/atlas", cells, boundary, catalog)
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
