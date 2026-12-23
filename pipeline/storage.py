"""Publish a portable data mart and query its wide map view with DuckDB."""

import duckdb
import pandas as pd


def write_mart(directory, grid, boundary, region, sources, observations, reference_date):
    directory.mkdir(parents=True, exist_ok=True)
    grid.drop(columns="area_share").to_parquet(directory / "dim_grid.parquet", index=False)
    boundary.assign(region_id=region["region_id"], name=region["name"], ags=region["ags"],
                    source_sha256=region["boundary"]["sha256"]).to_parquet(
        directory / "dim_region.parquet", index=False
    )
    grid[["grid_id", "area_share"]].assign(region_id=region["region_id"]).to_parquet(
        directory / "bridge_grid_region.parquet", index=False
    )
    facts = pd.DataFrame(
        (cell, indicator, sources[indicator]["sha256"], reference_date,
         *values.get(cell, (None, "missing")), "original_grid")
        for indicator, values in observations.items() for cell in grid.grid_id
    )
    facts.columns = [
        "grid_id", "indicator_id", "source_release_id", "reference_date",
        "value", "quality_status", "methodology",
    ]
    facts["reference_date"] = pd.to_datetime(facts["reference_date"]).dt.date
    facts.to_parquet(directory / "fact_population.parquet", index=False)
    pd.DataFrame([{"indicator_id": key, **source} for key, source in sources.items()]).to_parquet(
        directory / "indicator_catalog.parquet", index=False
    )
    with duckdb.connect() as connection:
        connection.from_parquet(str(directory / "fact_population.parquet")).create_view("facts")
        connection.from_parquet(str(directory / "bridge_grid_region.parquet")).create_view("bridge")
        counts = connection.execute("""
            SELECT count(*), count(DISTINCT (grid_id, indicator_id, source_release_id, reference_date))
            FROM facts
        """).fetchone()
        if counts != (len(grid) * len(sources),) * 2:
            raise ValueError("Die Faktentabelle enthält doppelte oder fehlende Schlüssel.")
        values = connection.execute("""
            SELECT grid_id, area_share,
                   first(value ORDER BY indicator_id) FILTER (WHERE indicator_id = 'population') AS population,
                   first(value ORDER BY indicator_id) FILTER (WHERE indicator_id = 'average_age') AS average_age,
                   first(quality_status) FILTER (WHERE indicator_id = 'population') AS population_status,
                   first(quality_status) FILTER (WHERE indicator_id = 'average_age') AS average_age_status
            FROM bridge JOIN facts USING (grid_id)
            GROUP BY grid_id, area_share ORDER BY grid_id
        """).df()
    return grid[["grid_id", "geometry"]].merge(values, on="grid_id", validate="one_to_one")
