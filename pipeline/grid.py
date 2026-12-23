"""Build the canonical LAEA-Europe grid and its regional intersection."""

from math import floor, ceil

import geopandas as gpd
from pyproj import CRS
from shapely import box, intersection, area, orient_polygons


def grid_id(easting: int, northing: int) -> str:
    if min(easting, northing) < 0 or easting % 100 or northing % 100:
        raise ValueError(f"Nicht am 100-m-Raster ausgerichtet: {easting}, {northing}")
    return f"CRS3035RES100mN{northing}E{easting}"


def build_grid(path):
    boundary = gpd.read_file(path).to_crs(CRS.from_epsg(3035))
    if boundary.empty or not boundary.is_valid.all() or not boundary.geom_type.isin(
        ["Polygon", "MultiPolygon"]
    ).all():
        raise ValueError("Die Gebietsgrenze muss aus gültigen Polygonen bestehen.")
    region = boundary.geometry.union_all()
    west, south, east, north = region.bounds
    rows = []
    for y in range(floor(south / 100) * 100, ceil(north / 100) * 100, 100):
        for x in range(floor(west / 100) * 100, ceil(east / 100) * 100, 100):
            rows.append((x, y))
    cells = box(
        [x for x, _ in rows], [y for _, y in rows],
        [x + 100 for x, _ in rows], [y + 100 for _, y in rows],
    )
    shares = area(intersection(cells, region)) / 10_000
    records = [
        dict(grid_id=grid_id(x, y), resolution_m=100, easting=x, northing=y,
             geometry=cell, centroid=cell.centroid, area_share=min(1., float(share)))
        for (x, y), cell, share in zip(rows, cells, shares, strict=True)
        if share > 0
    ]
    grid = gpd.GeoDataFrame(records, crs=boundary.crs)
    grid["centroid"] = gpd.GeoSeries(grid["centroid"], crs=boundary.crs)
    grid["geometry"] = orient_polygons(grid.geometry.array)
    return grid, gpd.GeoDataFrame(geometry=[orient_polygons(region)], crs=boundary.crs)
