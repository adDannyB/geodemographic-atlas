"""Read the Destatis 100 m CSV members without unpacking national tables."""

import csv
from decimal import Decimal
from io import TextIOWrapper
from zipfile import ZipFile

from .grid import grid_id

ID, X, Y, FLAG = "GITTER_ID_100m", "x_mp_100m", "y_mp_100m", "werterlaeuternde_Zeichen"


def decode_value(raw, flag, integer):
    if flag not in ("", "KLAMMERN"):
        raise ValueError(f"Unbekanntes werterläuterndes Zeichen: {flag!r}")
    if raw in ("–", "-"):
        return None, "zero_or_perturbed"
    if not raw:
        return None, "missing"
    value = Decimal(raw.replace(",", "."))
    if not value.is_finite() or value < 0:
        raise ValueError(f"Ungültiger Zensuswert: {raw!r}")
    if integer and value != value.to_integral_value() or not integer and value > 130:
        raise ValueError(f"Zensuswert außerhalb des Merkmalsbereichs: {raw!r}")
    return float(value), "uncertain" if flag else "valid"


def load_observations(path, source, grid):
    cells = set(grid.grid_id)
    west, south, east, north = grid.total_bounds
    column = source["column"]
    selected = {}
    with ZipFile(path) as archive, archive.open(source["member"]) as member:
        rows = csv.DictReader(TextIOWrapper(member, encoding="utf-8-sig"), delimiter=";")
        expected = [ID, X, Y, column]
        if source["precision"]:
            expected.append(FLAG)
        if rows.fieldnames != expected:
            raise ValueError(f"Unerwartetes CSV-Schema: {rows.fieldnames}")
        for row in rows:
            x, y = int(row[X]), int(row[Y])
            identifier = row[ID]
            in_bounds = west < x < east and south < y < north
            if not in_bounds and identifier not in cells:
                continue
            if identifier != grid_id(x - 50, y - 50):
                raise ValueError(f"Raster-ID und Mittelpunkt widersprechen sich: {identifier}")
            if identifier not in cells:
                continue
            if identifier in selected:
                raise ValueError(f"Doppelte Raster-ID: {identifier}")
            selected[identifier] = decode_value(row[column], row.get(FLAG, ""), not source["precision"])
    if not selected:
        raise ValueError(f"Keine räumlich passenden Beobachtungen in {path.name}")
    return selected
