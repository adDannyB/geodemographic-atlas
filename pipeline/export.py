"""Export the versioned static browser contract."""

import json


def write_web(directory, cells, boundary, catalog):
    directory.mkdir(parents=True, exist_ok=True)
    for name, frame in (("cells", cells), ("boundary", boundary)):
        web = frame.to_crs(4326)
        web["geometry"] = web.geometry.set_precision(0.0000001).orient_polygons()
        payload = web.to_geo_dict(drop_id=True)
        for feature in payload["features"]:
            if name == "cells":
                props = feature["properties"]
                feature["id"] = props["grid_id"]
                props["area_share"] = round(props["area_share"], 7)
        write_json(directory / f"{name}.geojson", payload)
    write_json(directory / "catalog.json", catalog)


def write_json(path, payload):
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(payload, ensure_ascii=False, allow_nan=False, separators=(",", ":")))
    temporary.replace(path)
