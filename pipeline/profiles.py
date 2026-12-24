"""Regional boundaries and comparable profiles built from the official grid and OSM."""

import geopandas as gpd
import pandas as pd

from .osm import assign_points, osm_metrics


# Published counts can be summed. Ratios and averages are summarized across the grid as medians.
CENSUS_METRICS = {
    "population": "sum", "households_total": "sum", "families_total": "sum",
    "average_age": "median", "net_rent": "median", "ownership_rate": "median",
    "vacancy_rate": "median", "dwelling_area": "median",
}


def read_areas(path, level, source, boundary):
    frame = gpd.read_file(path).to_crs(boundary.crs).rename(columns={
        source["code_field"]: "code", source["name_field"]: "name",
    })
    if frame.empty or frame[["code", "name"]].isna().any().any():
        raise ValueError(f"Gebietsschlüssel oder Namen fehlen: {level}")
    frame["code"] = frame["code"].astype(str)
    frame["area_id"] = level + ":" + frame["code"]
    frame["level"] = level
    if (not frame.area_id.is_unique or not frame.is_valid.all()
            or not frame.geom_type.isin(["Polygon", "MultiPolygon"]).all()):
        raise ValueError(f"Ungültige Gebietsgeometrien oder doppelte Schlüssel: {level}")
    return frame[["area_id", "level", "code", "name", "geometry"]].sort_values("area_id").reset_index(drop=True)


def build_profiles(areas, cells, features):
    profiles = []
    for frame in areas.values():
        assignment = assign_points(cells.geometry.centroid, frame.geometry)
        metrics = osm_metrics(frame.geometry, features)
        for index, row in enumerate(frame.itertuples(index=False)):
            candidates = cells.loc[assignment == index]
            indicators = {}
            for key, operation in CENSUS_METRICS.items():
                values = candidates[key].dropna()
                indicators[key] = {
                    "value": round(float(values.agg(operation)), 3) if len(values) else None,
                    "published": len(values),
                    "uncertain": int(candidates[f"{key}_status"].eq("uncertain").sum()),
                }
            profiles.append({
                "area_id": row.area_id, "level": row.level, "name": row.name, "code": row.code,
                "area_m2": round(row.geometry.area, 2), "cells": len(candidates),
                "census": indicators, "osm": {key: values[index].item() for key, values in metrics.items()},
            })
    return profiles


def write_spatial_mart(directory, areas, cells, features, profiles, osm_source):
    gpd.GeoDataFrame(pd.concat(areas.values(), ignore_index=True), crs=cells.crs).to_parquet(
        directory / "dim_areas.parquet", index=False,
    )
    for level, frame in areas.items():
        assignment = assign_points(cells.geometry.centroid, frame.geometry)
        picked = assignment >= 0
        pd.DataFrame({
            "grid_id": cells.grid_id.to_numpy()[picked], "area_id": frame.area_id.to_numpy()[assignment[picked]],
        }).to_parquet(directory / f"bridge_grid_{level}.parquet", index=False)
    osm_dir = directory / "osm"
    osm_dir.mkdir(exist_ok=True)
    for name, frame in features.items():
        frame.assign(snapshot=osm_source["snapshot"]).to_parquet(osm_dir / f"{name}.parquet", index=False)
    cells_osm = osm_metrics(cells.geometry, features)
    pd.DataFrame({"grid_id": cells.grid_id, "snapshot": osm_source["snapshot"], **cells_osm}).to_parquet(
        osm_dir / "grid_metrics.parquet", index=False,
    )
    pd.json_normalize(profiles).to_parquet(directory / "area_profiles.parquet", index=False)
