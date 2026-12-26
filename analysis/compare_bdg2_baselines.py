
from pathlib import Path
import pandas as pd
import numpy as np

from sklearn.metrics import (
    mean_absolute_error,
    mean_squared_error,
    r2_score
)

PROJECT_DIR = Path(__file__).resolve().parents[1]

BASE_DIR = PROJECT_DIR / "data" / "processed" / "bdg2"
MODEL_DIR = BASE_DIR / "model_ready"
RESULT_DIR = BASE_DIR / "model_results"

BUILDINGS = [
    "Robin_education_Zenia",
    "Lamb_industrial_Carla",
    "Hog_education_Donnie"
]

results = []

for building in BUILDINGS:

    print("\n" + "=" * 65)
    print("BUILDING:", building)

    # Load model-ready data
    data = pd.read_csv(
        MODEL_DIR / f"{building}_model_ready.csv"
    )

    # Load Random Forest predictions
    predictions = pd.read_csv(
        RESULT_DIR / f"{building}_predictions.csv"
    )

    data["timestamp"] = pd.to_datetime(data["timestamp"])
    data["target_timestamp"] = pd.to_datetime(
        data["target_timestamp"]
    )

    predictions["target_timestamp"] = pd.to_datetime(
        predictions["target_timestamp"]
    )

    # Select chronological test data
    test = data[data["split"] == "test"].copy()

    # Align model predictions with actual observations
    comparison = test[
        ["target_timestamp", "target_electricity"]
    ].merge(
        predictions,
        on="target_timestamp",
        how="inner",
        validate="one_to_one"
    )

    if len(comparison) != len(test):
        raise ValueError(
            f"Prediction alignment problem: {building}"
        )

    # Load COMPLETE historical electricity data.
    # Do not use model_ready data here because rows with
    # missing weather values have already been removed.
    raw = pd.read_csv(
        BASE_DIR / f"{building}.csv"
    )

    raw["timestamp"] = pd.to_datetime(raw["timestamp"])

    energy_series = raw.set_index(
        "timestamp"
    )["electricity"]

    target_time = comparison["target_timestamp"]

    # Baseline 1: Persistence
    # Next-hour consumption = current-hour consumption
    comparison["Persistence"] = energy_series.reindex(
        target_time - pd.Timedelta(hours=1)
    ).to_numpy()

    # Baseline 2: Same hour on previous day
    comparison["Seasonal_24h"] = energy_series.reindex(
        target_time - pd.Timedelta(hours=24)
    ).to_numpy()

    # Baseline 3: Same hour on previous week
    comparison["Seasonal_168h"] = energy_series.reindex(
        target_time - pd.Timedelta(hours=168)
    ).to_numpy()

    actual = comparison["target_electricity"].to_numpy()

    model_columns = [
        "Energy_Only_prediction",
        "Energy_Temperature_prediction",
        "Energy_Full_Weather_prediction",
        "Persistence",
        "Seasonal_24h",
        "Seasonal_168h"
    ]

    for column in model_columns:

        predicted = comparison[column].to_numpy()

        # Check for missing or invalid predictions
        if not np.isfinite(predicted).all():
            missing_count = np.sum(~np.isfinite(predicted))

            raise ValueError(
                f"Missing values in {building}, {column}. "
                f"Count: {missing_count}"
            )

        mae = mean_absolute_error(actual, predicted)

        rmse = np.sqrt(
            mean_squared_error(actual, predicted)
        )

        r2 = r2_score(actual, predicted)

        results.append({
            "building": building,
            "method": column.replace("_prediction", ""),
            "test_rows": len(actual),
            "MAE_kWh": mae,
            "RMSE_kWh": rmse,
            "R2": r2
        })

        print(
            f"{column:35} "
            f"MAE={mae:.4f}  "
            f"RMSE={rmse:.4f}  "
            f"R2={r2:.4f}"
        )

    # Save individual building comparison
    output_file = (
        RESULT_DIR / f"{building}_baseline_comparison.csv"
    )

    comparison.to_csv(output_file, index=False)

    print("\nSaved:", output_file)


# Save combined comparison for all three buildings
results_df = pd.DataFrame(results)

summary_file = RESULT_DIR / "bdg2_baseline_comparison.csv"

results_df.to_csv(summary_file, index=False)

print("\n" + "=" * 65)
print("FINAL BASELINE COMPARISON")

print(
    results_df.round(4).to_string(index=False)
)

print("\nSummary saved:", summary_file)
