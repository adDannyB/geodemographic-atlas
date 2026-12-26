import csv
from datetime import date
from io import TextIOWrapper
import json
from pathlib import Path
from shutil import copytree
from zipfile import ZipFile

import geopandas as gpd
import pandas as pd
import pytest
import yaml
from pyproj import Transformer
from shapely import box

from pipeline.__main__ import run
from pipeline.grid import build_grid, grid_id
from pipeline.history import CATEGORY_HEADER, POPULATION_HEADER, add_comparison, load_history
from pipeline.osm import osm_metrics
from pipeline.zensus import decode_value, load_observations


ROOT = Path(__file__).resolve().parents[1]


def test_osm_overlap_and_point_assignment():
    # Synthetic polygons and points on a shared edge.
    zones = gpd.GeoSeries([box(0, 0, 10, 10), box(10, 0, 20, 10)], crs=3035)
    footprints = gpd.GeoDataFrame(geometry=[box(0, 0, 8, 8), box(4, 0, 12, 8)], crs=3035)
    points = gpd.GeoDataFrame(geometry=[box(9, 4, 11, 6).centroid], crs=3035)
    metrics = osm_metrics(zones, {"green": footprints, "buildings": footprints, "poi": points})
    assert metrics["green_m2"].tolist() == [80, 16]
    assert metrics["buildings_m2"].tolist() == [80, 16]
    assert metrics["buildings_count"].tolist() == [2, 0]
    assert metrics["poi_count"].tolist() == [1, 0]


def test_crs_axis_order_and_id():
    inverse = Transformer.from_crs(3035, 4326, always_xy=True)
    forward = Transformer.from_crs(4326, 3035, always_xy=True)
    assert inverse.transform(4321000, 3210000) == pytest.approx((10, 52))
    x, y = 4284050, 3239050
    assert forward.transform(*inverse.transform(x, y)) == pytest.approx((x, y), abs=.002)
    assert grid_id(x - 50, y - 50) == "CRS3035RES100mN3239000E4284000"
    with pytest.raises(ValueError):
        grid_id(x, y)


def test_positive_area_and_full_geometry(tmp_path):
    # Synthetic geometry used only as a regression fixture.
    path = tmp_path / "synthetic.geojson"
    gpd.GeoDataFrame(geometry=[box(4321000, 3210000, 4321150, 3210100)], crs=3035).to_file(path)
    grid, _ = build_grid(path)
    assert list(grid.area_share) == pytest.approx([1, .5])
    assert grid.geometry.area.tolist() == [10000, 10000]
    assert grid.grid_id.is_unique
    assert grid.centroid.crs.to_epsg() == 3035


@pytest.mark.parametrize(("raw", "flag", "integer", "expected"), [
    ("0", "", True, (0, "valid")),
    ("", "", True, (None, "missing")),
    ("–", "", True, (None, "zero_or_perturbed")),
    ("38,25", "KLAMMERN", False, (38.25, "uncertain")),
])
def test_value_status(raw, flag, integer, expected):
    assert decode_value(raw, flag, integer) == expected


@pytest.mark.parametrize("invalid", ["-1", "1,5", "NaN"])
def test_invalid_population(invalid):
    with pytest.raises(ValueError):
        decode_value(invalid, "", True)


def test_reject_duplicate_source_ids(tmp_path):
    # Synthetic CSV used only as a regression fixture.
    grid = gpd.GeoDataFrame({"grid_id": [grid_id(4321000, 3210000)]},
                            geometry=[box(4321000, 3210000, 4321100, 3210100)], crs=3035)
    path = tmp_path / "synthetic.zip"
    with ZipFile(path, "w") as archive:
        archive.writestr("test.csv", "GITTER_ID_100m;x_mp_100m;y_mp_100m;Einwohner\n" +
                         f"{grid.grid_id.iloc[0]};4321050;3210050;5\n" * 2)
    with pytest.raises(ValueError, match="Doppelte"):
        load_observations(path, {
            "member": "test.csv", "precision": 0, "indicators": {"population": {"column": "Einwohner"}},
        }, grid)


def test_legacy_grid_and_suppression(tmp_path):
    easting, northing = 4321000, 3210000
    identifier = grid_id(easting, northing)
    grid = gpd.GeoDataFrame({"grid_id": [identifier], "easting": [easting], "northing": [northing]})
    path = tmp_path / "synthetic_2011.zip"
    with ZipFile(path, "w") as archive:
        archive.writestr("population.csv", POPULATION_HEADER + b"\r\n100mN32100E43210;4321050;3210050;-1\r\n")
        archive.writestr("age.csv", CATEGORY_HEADER + b"\r\n" +
                         f"100mN32100E43210;{identifier};ALTER_KURZ;5;65 und älter;-1;2\r\n".encode("latin-1"))
    population = load_history(path, {
        "format": "population", "member": "population.csv", "indicators": {"population": {}},
    }, grid)
    ages = load_history(path, {
        "format": "category", "member": "age.csv", "category": "ALTER_KURZ",
        "indicators": {"age_65_plus": {"code": 5}},
    }, grid)
    assert population["population"][identifier] == (None, "uninhabited_or_suppressed")
    assert ages["age_65_plus"][identifier] == (None, "suppressed")
    cells, counts = add_comparison(grid.assign(population=23), {"population": {}}, population)
    assert pd.isna(cells.change_population.iloc[0])
    assert counts["population"]["paired_count"] == 0


def test_real_import_and_repeatability(tmp_path):
    raw = ROOT / "data/raw"
    census = yaml.safe_load((ROOT / "config/sources/zensus2022.yaml").read_text())
    datasets = census["datasets"]
    history = yaml.safe_load((ROOT / "config/sources/zensus2011.yaml").read_text())
    region = yaml.safe_load((ROOT / "config/regions/osnabrueck.yaml").read_text())
    required = (region["boundary"]["filename"], *(source["filename"] for source in datasets.values()),
                *(source["filename"] for source in history["datasets"].values()),
                *(source["filename"] for source in region["areas"].values()), region["osm"]["filename"])
    if not all((raw / name).is_file() for name in required):
        pytest.skip("Für den Integrationstest zuerst die Datenpipeline ausführen.")
    copytree(ROOT / "config", tmp_path / "config")
    (tmp_path / "data").mkdir()
    (tmp_path / "data/raw").symlink_to(raw, target_is_directory=True)
    run(tmp_path, "osnabrueck", offline=True)
    output = tmp_path / "frontend/public/atlas"
    first = {path.name: path.read_bytes() for path in output.iterdir()}
    mart = tmp_path / "data/processed/osnabrueck"
    first_mart = {path.relative_to(mart): path.read_bytes() for path in mart.rglob("*.parquet")}
    run(tmp_path, "osnabrueck", offline=True)
    assert first == {path.name: path.read_bytes() for path in output.iterdir()}
    assert first_mart == {path.relative_to(mart): path.read_bytes() for path in mart.rglob("*.parquet")}

    grid = gpd.read_parquet(mart / "dim_grid.parquet")
    bridge = pd.read_parquet(mart / "bridge_grid_region.parquet")
    all_facts = pd.read_parquet(mart / "fact_population.parquet")
    facts = all_facts[all_facts.reference_date == date(2022, 5, 15)]
    historical = all_facts[all_facts.reference_date == date(2011, 5, 9)]
    assert len(grid) == grid.grid_id.nunique() == 12445
    assert set(grid.grid_id) == {grid_id(x, y) for x, y in zip(grid.easting, grid.northing)}
    assert (grid.geometry.area == 10000).all()
    assert bridge.area_share.between(0, 1, inclusive="right").all()
    assert (bridge.area_share < 1).any()
    assert (output / "cells.geojson").stat().st_size < 10_000_000

    web_cells = {
        feature["id"]: feature["properties"]
        for feature in json.loads(first["cells.geojson"])["features"]
    }
    expected_rows = {
        "population": 4138, "average_age": 4138, "age_groups": 4138,
        "average_household_size": 3705, "household_sizes": 3699, "family_types": 3355,
        "rent": 2746, "ownership": 3657, "vacancy": 3697, "dwelling_area": 3699,
    }
    assert facts.indicator_id.nunique() == 34
    for dataset, source in datasets.items():
        ids = set(grid.grid_id)
        with ZipFile(raw / source["filename"]) as archive, archive.open(source["member"]) as member:
            rows = {
                row["GITTER_ID_100m"]: row
                for row in csv.DictReader(TextIOWrapper(member, encoding="utf-8-sig"), delimiter=";")
                if row["GITTER_ID_100m"] in ids
            }
        assert len(rows) == expected_rows[dataset]
        for indicator, item in source["indicators"].items():
            subset = facts[facts.indicator_id == indicator].set_index("grid_id")
            published = {}
            statuses = {}
            for identifier, row in rows.items():
                raw_value = row[item["column"]]
                if raw_value == "–":
                    statuses[identifier] = "zero_or_perturbed"
                else:
                    published[identifier] = float(raw_value.replace(",", "."))
                    if row.get("werterlaeuternde_Zeichen") == "KLAMMERN":
                        statuses[identifier] = "uncertain"
            assert subset.value.dropna().to_dict() == published
            assert subset.loc[~subset.index.isin(rows), "quality_status"].eq("missing").all()
            assert subset[subset.quality_status.isin(["uncertain", "zero_or_perturbed"])].quality_status.to_dict() == statuses
            assert {cell: props[indicator] for cell, props in web_cells.items() if indicator in props} == published
            status_key = f"{indicator}_status"
            assert {cell: props[status_key] for cell, props in web_cells.items() if status_key in props} == statuses

    comparison = json.loads(first["catalog.json"])["history"]["indicators"]
    assert len(comparison) == historical.indicator_id.nunique() == 6
    expected_paired = {
        "population": 3924, "age_under_18": 2380, "age_18_29": 2257,
        "age_30_49": 2955, "age_50_64": 2832, "age_65_plus": 2790,
    }
    for indicator, count in expected_paired.items():
        old = historical[historical.indicator_id == indicator].set_index("grid_id").value
        current = facts[facts.indicator_id == indicator].set_index("grid_id").value
        paired = (current - old).dropna()
        assert len(paired) == count == comparison[indicator]["paired_count"]
        assert {cell: props[f"historical_{indicator}"] for cell, props in web_cells.items()
                if f"historical_{indicator}" in props} == old.dropna().to_dict()
        assert {cell: props[f"change_{indicator}"] for cell, props in web_cells.items()
                if f"change_{indicator}" in props} == paired.to_dict()
    # Published values from both 2011 national CSV archives checked on the same raster ID.
    sample = web_cells["CRS3035RES100mN3238000E4186000"]
    assert (sample["historical_population"], sample["population"], sample["change_population"]) == (25, 38, 13)
    assert (sample["historical_age_under_18"], sample["age_under_18"], sample["change_age_under_18"]) == (3, 12, 9)
    assert historical.quality_status.eq("uninhabited_or_suppressed").sum() == 8259

    typology = json.loads(first["catalog.json"])["typology"]
    assignments = pd.read_parquet(mart / "typology_assignments.parquet").set_index("grid_id")
    assert set(assignments.index) == set(grid.grid_id)
    assert assignments.index.is_unique
    inputs = facts[facts.indicator_id.isin(typology["features"])].pivot(
        index="grid_id", columns="indicator_id", values="value",
    )
    expected_cells = inputs.dropna().loc[lambda values: values.population.ge(typology["min_population"])]
    assigned = assignments.typology_id.dropna()
    assert len(assigned) == typology["classified_cells"] == 2652
    assert set(assigned.index) == set(expected_cells.index)
    assert {cell: props["typology_id"] for cell, props in web_cells.items() if "typology_id" in props} == assigned.to_dict()
    assert assignments.typology_status.eq("below_threshold").sum() == typology["small_cells"]
    assert assignments.typology_status.eq("missing").sum() == typology["missing_cells"]
    assert len(typology["profiles"]) == 2
    for profile in typology["profiles"]:
        members = assigned[assigned.eq(profile["id"])].index
        assert len(members) == profile["cells"]
        metrics = expected_cells.loc[members].median().round(2)
        assert profile["median"] == metrics.to_dict()
    validation = typology["validation"]
    assert {item["k"] for item in validation["candidates"]} == {2, 3, 4, 5, 6}
    assert validation["selected"]["silhouette"] == max(
        item["silhouette"] for item in validation["candidates"] if item["accepted"]
    )
    assert validation["selected"]["median_spatial_ari"] > .9
    assert validation["clean_ari"] > .75
    assert validation["neighborhood"]["same_type"] > validation["neighborhood"]["random_expected"]

    areas = gpd.read_parquet(mart / "dim_areas.parquet")
    profiles = json.loads(first["profiles.json"])
    assert areas.groupby("level").size().to_dict() == {"districts": 118, "neighborhoods": 23}
    assert len(profiles) == len(areas)
    assert set(areas.area_id) == {profile["area_id"] for profile in profiles}
    for level in ("districts", "neighborhoods"):
        areas_bridge = pd.read_parquet(mart / f"bridge_grid_{level}.parquet")
        assert areas_bridge.grid_id.is_unique
        by_area = areas_bridge.groupby("area_id").size()
        for profile in (item for item in profiles if item["level"] == level):
            assert profile["cells"] == by_area.get(profile["area_id"], 0)
            assert 0 <= profile["osm"]["green_m2"] <= profile["area_m2"] + .01
            cell_ids = areas_bridge.loc[areas_bridge.area_id == profile["area_id"], "grid_id"]
            values = facts[facts.grid_id.isin(cell_ids) & facts.indicator_id.eq("net_rent")].value.dropna()
            rent = profile["census"]["net_rent"]
            assert rent["published"] == len(values)
            assert rent["value"] == (round(values.median(), 3) if len(values) else None)
    grid_osm = pd.read_parquet(mart / "osm/grid_metrics.parquet")
    assert set(grid_osm.grid_id) == set(grid.grid_id)
    for key in ("buildings", "green", "poi"):
        objects = gpd.read_parquet(mart / "osm" / f"{key}.parquet")
        assert objects.osm_id.is_unique and objects.is_valid.all()
        assert len(objects) == len(json.loads(first[f"{key}.geojson"])["features"]) > 0
