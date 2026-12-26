"""Fit and validate an exploratory cell typology on published census values."""

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.metrics import adjusted_rand_score, silhouette_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.preprocessing import StandardScaler
from threadpoolctl import threadpool_limits

COLORS = ("#e69b63", "#6dbda9", "#9294dc", "#e7c77b", "#d97f9e", "#6ca9e4")


def spatial_agreement(positions, labels):
    by_position = dict(zip(positions, labels, strict=True))
    pairs = [
        label == by_position[neighbor]
        for (x, y), label in by_position.items()
        for neighbor in ((x + 100, y), (x, y + 100))
        if neighbor in by_position
    ]
    sizes = np.bincount(labels)
    expected = (sizes * (sizes - 1)).sum() / (len(labels) * (len(labels) - 1))
    return {
        "pairs": len(pairs),
        "same_type": round(sum(pairs) / len(pairs), 4) if pairs else None,
        "random_expected": round(float(expected), 4),
    }


def fit_typology(cells, config, sources):
    features = list(config["features"])
    values = cells[features]
    small = values.population.lt(config["min_population"])
    eligible = values.notna().all(axis=1) & ~small
    sample = cells.loc[eligible].sort_values("grid_id")
    original = sample[features].to_numpy(dtype=float)
    transformed = original.copy()
    for index, key in enumerate(features):
        if config["features"][key].get("transform") == "log1p":
            transformed[:, index] = np.log1p(transformed[:, index])
    positions = list(zip(sample.easting, sample.northing, strict=True))
    block = config["block_size_m"]
    groups = [f"{x // block}:{y // block}" for x, y in positions]
    if len(sample) <= max(config["candidates"]) or len(set(groups)) < 5:
        raise ValueError("Für die Typologie fehlen vollständige Zellen oder räumliche Prüfblöcke.")

    uncertain = sample[[f"{feature}_status" for feature in features]].eq("uncertain").any(axis=1).to_numpy()
    clean = ~uncertain
    scaler = StandardScaler()
    matrix = scaler.fit_transform(transformed)
    if np.any(scaler.var_ == 0):
        raise ValueError("Mindestens ein Typologiemerkmal weist keine Streuung auf.")
    folds = []
    splits = GroupShuffleSplit(n_splits=config["spatial_repeats"], test_size=.2, random_state=config["seed"])
    for train, test in splits.split(matrix, groups=groups):
        fit = StandardScaler().fit(transformed[train])
        folds.append((test, fit.transform(transformed[train]), fit.transform(transformed[test])))

    candidates = []
    models = {}
    with threadpool_limits(limits=1):
        for k in config["candidates"]:
            model = KMeans(n_clusters=k, n_init=24, random_state=config["seed"]).fit(matrix)
            counts = np.bincount(model.labels_, minlength=k)
            if np.count_nonzero(counts) != k:
                raise ValueError(f"Die Typologie enthält leere Cluster für k={k}.")
            agreements = [
                adjusted_rand_score(model.labels_[test],
                                    KMeans(n_clusters=k, n_init=12, random_state=config["seed"] + index + 1)
                                    .fit(train).predict(holdout))
                for index, (test, train, holdout) in enumerate(folds)
            ]
            silhouette = silhouette_score(matrix, model.labels_)
            median = float(np.median(agreements))
            smallest = float(counts.min() / len(sample))
            candidates.append({
                "k": k, "silhouette": round(float(silhouette), 4),
                "median_spatial_ari": round(median, 4), "min_spatial_ari": round(min(agreements), 4),
                "min_share": round(smallest, 4),
                "accepted": median >= config["min_spatial_ari"] and smallest >= config["min_cluster_share"],
            })
            models[k] = model
        acceptable = [item for item in candidates if item["accepted"]]
        if not acceptable:
            raise ValueError("Keine Typologie erfüllt die Mindestgröße und räumliche Stabilität.")
        selected = max(acceptable, key=lambda item: (item["silhouette"], -item["k"]))
        model = models[selected["k"]]
        clean_ari = None
        if clean.sum() > selected["k"]:
            clean_matrix = StandardScaler().fit_transform(transformed[clean])
            clean_model = KMeans(n_clusters=selected["k"], n_init=24, random_state=config["seed"]).fit(clean_matrix)
            clean_ari = round(adjusted_rand_score(model.labels_[clean], clean_model.labels_), 4)

    medians = [np.median(original[model.labels_ == index], axis=0) for index in range(selected["k"])]
    order = sorted(range(selected["k"]), key=lambda index: tuple(medians[index]))
    labels_by_cluster = {}
    profiles = []
    for rank, index in enumerate(order):
        identifier = f"typ-{rank + 1}"
        labels_by_cluster[index] = identifier
        weights = model.cluster_centers_[index]
        signals = np.argsort(-np.abs(weights), kind="stable")[:2]
        description = " · ".join(config["features"][features[i]]["higher" if weights[i] >= 0 else "lower"]
                                 for i in signals)
        cluster = model.labels_ == index
        profiles.append({
            "id": identifier, "label": description, "color": COLORS[rank],
            "cells": int(cluster.sum()), "uncertain_cells": int(uncertain[cluster].sum()),
            "median": dict(zip(features, medians[index].round(2).tolist(), strict=True)),
            "center_z": dict(zip(features, weights.round(6).tolist(), strict=True)),
        })

    assignments = cells[["grid_id"]].copy()
    assignments["typology_id"] = pd.Series(
        [labels_by_cluster[index] for index in model.labels_], index=sample.index, dtype="string",
    )
    assignments["typology_status"] = np.where(eligible, "valid", np.where(small, "below_threshold", "missing"))
    catalog = {
        "reference_date": sources[features[0]]["reference_date"],
        "features": features, "min_population": config["min_population"], "classified_cells": len(sample),
        "missing_cells": int((~eligible & ~small).sum()), "small_cells": int(small.sum()),
        "median": dict(zip(features, np.median(original, axis=0).round(2).tolist(), strict=True)),
        "profiles": profiles,
        "validation": {
            "selected": selected, "candidates": candidates, "spatial_repeats": config["spatial_repeats"],
            "block_size_m": block, "blocks": len(set(groups)), "clean_cells": int(clean.sum()),
            "clean_ari": clean_ari, "neighborhood": spatial_agreement(positions, model.labels_),
        },
    }
    return assignments, catalog
