"""Extract and measure selected OpenStreetMap objects in the configured region."""

import geopandas as gpd
import numpy as np
import osmium
from shapely import Point, area, from_wkb, intersection, make_valid, union_all
from shapely.strtree import STRtree


POI_TAGS = {
    "Bildung & Betreuung": {"amenity": {"school", "kindergarten", "childcare"}},
    "Gesundheit": {"amenity": {"hospital", "clinic", "doctors", "pharmacy"}},
    "Kultur": {"amenity": {"library", "theatre", "cinema"}, "tourism": {"museum"}},
    "Gastronomie": {"amenity": {"restaurant", "cafe", "fast_food"}},
    "Nahversorgung": {"shop": {"supermarket", "convenience"}},
    "Spielplätze": {"leisure": {"playground"}},
}
GREEN_TAGS = {
    "leisure": {"park", "garden", "nature_reserve", "recreation_ground"},
    "landuse": {"grass", "meadow", "forest", "recreation_ground", "village_green"},
    "natural": {"wood"},
}


def matches(tags, choices):
    return any(tags.get(key) in values for key, values in choices.items())


def polygon_parts(geometry):
    if geometry.geom_type == "Polygon":
        return [geometry]
    if geometry.geom_type in {"GeometryCollection", "MultiPolygon"}:
        return [part for component in geometry.geoms for part in polygon_parts(component)]
    return []


def read_osm(path, boundary):
    with osmium.io.Reader(str(path)) as reader:
        header = reader.header()
        bbox = header.box()
        west, south, east, north = boundary.to_crs(4326).total_bounds
        if not bbox.valid() or not (bbox.bottom_left.lon < west < east < bbox.top_right.lon
                                    and bbox.bottom_left.lat < south < north < bbox.top_right.lat):
            raise ValueError("Der OSM-Auszug deckt das Stadtgebiet nicht vollständig ab.")
        date = header.get("osmosis_replication_timestamp") or header.get("timestamp")
    if not date:
        raise ValueError("Im OSM-Auszug fehlt der Datenstand.")

    records = {key: [] for key in ("buildings", "green", "poi")}
    factory = osmium.geom.WKBFactory()
    stream = osmium.FileProcessor(str(path)).with_areas()
    stream.with_filter(osmium.filter.EntityFilter(osmium.osm.NODE | osmium.osm.AREA))
    stream.with_filter(osmium.filter.KeyFilter("building", "leisure", "landuse", "natural",
                                               "amenity", "tourism", "shop"))
    for obj in stream:
        tags = obj.tags
        category = next((name for name, choices in POI_TAGS.items() if matches(tags, choices)), None)
        if obj.is_node():
            if category and obj.location.valid():
                records["poi"].append((f"n{obj.id}", tags.get("name", ""), category,
                                       Point(obj.location.lon, obj.location.lat)))
        elif obj.is_area():
            building = tags.get("building") not in (None, "no")
            green = matches(tags, GREEN_TAGS)
            if not (building or green or category):
                continue
            geometry = from_wkb(bytes.fromhex(factory.create_multipolygon(obj)))
            geometry = union_all(polygon_parts(make_valid(geometry)))
            if geometry.is_empty:
                continue
            identifier = ("w" if obj.from_way() else "r") + str(obj.orig_id())
            for key, include in (("buildings", building), ("green", green), ("poi", category)):
                if include:
                    records[key].append((identifier, tags.get("name", ""), category if key == "poi" else "",
                                         geometry.representative_point() if key == "poi" else geometry))
    result = {}
    for key, objects in records.items():
        frame = gpd.GeoDataFrame(objects, columns=["osm_id", "name", "category", "geometry"],
                                 geometry="geometry", crs=4326).to_crs(boundary.crs)
        frame = frame.drop_duplicates("osm_id").sort_values("osm_id").reset_index(drop=True)
        if key == "poi":
            frame = frame[frame.geometry.covered_by(boundary.geometry.iloc[0])]
        else:
            frame = gpd.clip(frame, boundary, keep_geom_type=True)
            frame["geometry"] = [union_all(polygon_parts(geometry)) for geometry in frame.geometry]
            frame = frame[~frame.geometry.is_empty]
        if frame.empty:
            raise ValueError(f"Der OSM-Auszug enthält im Stadtgebiet keine Objekte für {key}.")
        result[key] = frame.sort_values("osm_id").reset_index(drop=True)
    return result, date


def assign_points(points, zones):
    """Choose one zone per point, including an explicit tie-break on shared edges."""
    point_ids, zone_ids = zones.sindex.query(points, predicate="covered_by")
    assigned = np.full(len(points), -1, dtype=int)
    for point, zone in sorted(zip(point_ids, zone_ids), reverse=True):
        assigned[point] = zone
    return assigned


def osm_metrics(zones, features):
    result = {}
    for name in ("buildings", "green"):
        polygons = features[name].geometry.to_numpy()
        tree = STRtree(polygons)
        covered = [
            area(union_all(intersection(polygons[tree.query(zone, predicate="intersects")], zone)))
            for zone in zones
        ]
        result[f"{name}_m2"] = np.round(covered, 2)
    for name, points in (
        ("buildings", features["buildings"].geometry.representative_point()),
        ("poi", features["poi"].geometry),
    ):
        assignment = assign_points(points, zones)
        result[f"{name}_count"] = np.bincount(assignment[assignment >= 0], minlength=len(zones))
    return result
