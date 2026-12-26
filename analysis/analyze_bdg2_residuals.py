
from pathlib import Path
import pandas as pd
import numpy as np

from sklearn.metrics import mean_absolute_error, mean_squared_error

PROJECT_DIR = Path(__file__).resolve().parents[1]

RESULT_DIR = (
    PROJECT_DIR / "data" / "processed" /
    "bdg2" / "model_results"
)

BUILDINGS = [
    "Robin_education_Zenia",
    "Lamb_industrial_Carla",
    "Hog_education_Donnie"
]

MODELS = [
    "Energy_Only",
    "Energy_Temperature",
    "Energy_Full_Weather"
]

all_summaries = []
all_error_ranges = []

for building in BUILDINGS:

    print("\n" + "=" * 75)
    print("BUILDING:", building)

    file_path = RESULT_DIR / f"{building}_predictions.csv"

    data = pd.read_csv(file_path)

    data["target_timestamp"] = pd.to_datetime(
        data["target_timestamp"]
    )

    building_summaries = []

    for model_name in MODELS:

        prediction_col = f"{model_name}_prediction"

        actual = data["actual_electricity"]
        predicted = data[prediction_col]

        residual = actual - predicted
        absolute_error = residual.abs()

        # Error statistics
        mae = mean_absolute_error(actual, predicted)

        rmse = np.sqrt(
            mean_squared_error(actual, predicted)
        )

        summary = {
            "building": building,
            "model": model_name,
            "test_rows": len(data),
            "MAE_kWh": mae,
            "RMSE_kWh": rmse,
            "Mean_Residual_kWh": residual.mean(),
            "Residual_STD_kWh": residual.std(),
            "Mean_Absolute_Error_kWh": absolute_error.mean(),
            "Median_Absolute_Error_kWh": absolute_error.median(),
            "P95_Absolute_Error_kWh": absolute_error.quantile(0.95),
            "Max_Absolute_Error_kWh": absolute_error.max(),
            "Underprediction_Percent": (residual > 0).mean() * 100,
            "Overprediction_Percent": (residual < 0).mean() * 100
        }

        building_summaries.append(summary)
        all_summaries.append(summary)

        # Error distribution
        error_ranges = [
            ("0-5 kWh", 0, 5),
            ("5-10 kWh", 5, 10),
            ("10-20 kWh", 10, 20),
            ("20-50 kWh", 20, 50),
            ("Above 50 kWh", 50, np.inf)
        ]

        for range_name, lower, upper in error_ranges:

            count = (
                (absolute_error >= lower) &
                (absolute_error < upper)
            ).sum()

            all_error_ranges.append({
                "building": building,
                "model": model_name,
                "error_range": range_name,
                "count": int(count),
                "percentage": count / len(data) * 100
            })

    summary_df = pd.DataFrame(building_summaries)

    print("\nMODEL ERROR SUMMARY")

    print(
        summary_df.round(4).to_string(index=False)
    )

    # Save individual residual data
    for model_name in MODELS:

        prediction_col = f"{model_name}_prediction"

        residual_data = data[
            ["building", "target_timestamp", "actual_electricity"]
        ].copy()

        residual_data["predicted_electricity"] = data[
            prediction_col
        ]

        residual_data["residual"] = (
            residual_data["actual_electricity"] -
            residual_data["predicted_electricity"]
        )

        residual_data["absolute_error"] = (
            residual_data["residual"].abs()
        )

        residual_file = RESULT_DIR / (
            f"{building}_{model_name}_residuals.csv"
        )

        residual_data.to_csv(
            residual_file,
            index=False
        )


# Save combined summaries
summary_all = pd.DataFrame(all_summaries)

summary_all.to_csv(
    RESULT_DIR / "bdg2_residual_summary.csv",
    index=False
)

ranges_all = pd.DataFrame(all_error_ranges)

ranges_all.to_csv(
    RESULT_DIR / "bdg2_residual_error_distribution.csv",
    index=False
)

print("\n" + "=" * 75)
print("FINAL RESIDUAL ANALYSIS")

print(
    summary_all.round(4).to_string(index=False)
)

print("\nERROR DISTRIBUTION")

print(
    ranges_all.round(2).to_string(index=False)
)

print("\nSaved files:")
print("bdg2_residual_summary.csv")
print("bdg2_residual_error_distribution.csv")
print("Individual building residual CSV files")
