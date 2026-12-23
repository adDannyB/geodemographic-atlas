import csv
from io import TextIOWrapper
from pathlib import Path
from zipfile import ZipFile

import geopandas as gpd
import pandas as pd
import pytest
import yaml
from pyproj import Transformer
from shapely import box

from pipeline.__main__ import run
from pipeline.grid import build_grid, grid_id
from pipeline.zensus import decode_value, load_observations


ROOT = Path(__file__).resolve().parents[1]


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
        load_observations(path, {"member": "test.csv", "column": "Einwohner", "precision": 0}, grid)


def test_real_import_and_repeatability(tmp_path):
    raw = ROOT / "data/raw"
    required = ("osnabrueck.geojson", "population.zip", "average_age.zip")
    if not all((raw / name).is_file() for name in required):
        pytest.skip("Für den Integrationstest zuerst die Datenpipeline ausführen.")
    (tmp_path / "config").symlink_to(ROOT / "config", target_is_directory=True)
    (tmp_path / "data").mkdir()
    (tmp_path / "data/raw").symlink_to(raw, target_is_directory=True)
    run(tmp_path, "osnabrueck", offline=True)
    output = tmp_path / "frontend/public/atlas"
    first = {path.name: path.read_bytes() for path in output.iterdir()}
    mart = tmp_path / "data/processed/osnabrueck"
    first_mart = {path.name: path.read_bytes() for path in mart.iterdir()}
    run(tmp_path, "osnabrueck", offline=True)
    assert first == {path.name: path.read_bytes() for path in output.iterdir()}
    assert first_mart == {path.name: path.read_bytes() for path in mart.iterdir()}

    grid = gpd.read_parquet(mart / "dim_grid.parquet")
    bridge = pd.read_parquet(mart / "bridge_grid_region.parquet")
    facts = pd.read_parquet(mart / "fact_population.parquet")
    assert len(grid) == grid.grid_id.nunique() == 12445
    assert set(grid.grid_id) == {grid_id(x, y) for x, y in zip(grid.easting, grid.northing)}
    assert (grid.geometry.area == 10000).all()
    assert bridge.area_share.between(0, 1, inclusive="right").all()
    assert (bridge.area_share < 1).any()
    assert (output / "cells.geojson").stat().st_size < 6_000_000

    census = yaml.safe_load((ROOT / "config/sources/zensus2022.yaml").read_text())
    for indicator, source in census["indicators"].items():
        subset = facts[facts.indicator_id == indicator].set_index("grid_id")
        with ZipFile(raw / source["filename"]) as archive, archive.open(source["member"]) as member:
            expected = {
                row["GITTER_ID_100m"]: float(row[source["column"]].replace(",", "."))
                for row in csv.DictReader(TextIOWrapper(member, encoding="utf-8-sig"), delimiter=";")
                if row["GITTER_ID_100m"] in subset.index
            }
        assert len(expected) == 4138
        assert subset.value.dropna().to_dict() == expected
        assert subset.loc[~subset.index.isin(expected), "quality_status"].eq("missing").all()
