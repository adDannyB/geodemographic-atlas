"""Export the versioned static browser contract."""

import json

import pandas as pd
import geopandas as gpd


def write_web(directory, cells, boundary, catalog):
    directory.mkdir(parents=True, exist_ok=True)
    for name, frame in (("cells", cells), ("boundary", boundary)):
        web = frame.to_crs(4326)
        web["geometry"] = web.geometry.set_precision(0.0000001).orient_polygons()
        payload = web.to_geo_dict(drop_id=True)
        for feature in payload["features"]:
            if name == "cells":
                props = {
                    key: value for key, value in feature["properties"].items()
                    if value is not None and not (key.endswith("_status") and value in ("valid", "missing"))
                }
                feature["properties"] = props
                feature["id"] = props["grid_id"]
                props["area_share"] = round(props["area_share"], 7)
        write_json(directory / f"{name}.geojson", payload)
    write_json(directory / "catalog.json", catalog)


def write_json(path, payload):
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(payload, ensure_ascii=False, allow_nan=False, separators=(",", ":")))
    temporary.replace(path)


def write_spatial_web(directory, areas, osm, profiles):
    directory.mkdir(parents=True, exist_ok=True)
    combined = gpd.GeoDataFrame(pd.concat(areas.values(), ignore_index=True), crs=next(iter(areas.values())).crs)
    for key, frame in {"areas": combined, **osm}.items():
        web = frame.copy()
        if key != "poi":
            web["geometry"] = web.geometry.simplify(0.35, preserve_topology=True)
        web = web.to_crs(4326)
        web["geometry"] = web.geometry.set_precision(0.0000001).orient_polygons()
        write_json(directory / f"{key}.geojson", web.to_geo_dict(drop_id=True))
    write_json(directory / "profiles.json", profiles)
