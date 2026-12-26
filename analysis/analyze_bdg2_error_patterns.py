
from pathlib import Path
import pandas as pd
import numpy as np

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

hour_results = []
load_results = []
extreme_results = []

for building in BUILDINGS:

    print("\n" + "=" * 70)
    print("BUILDING:", building)

    data = pd.read_csv(
        RESULT_DIR / f"{building}_predictions.csv"
    )

    data["target_timestamp"] = pd.to_datetime(
        data["target_timestamp"]
    )

    data["target_hour"] = (
        data["target_timestamp"].dt.hour
    )

    # Divide actual consumption into four load groups
    data["load_band"] = pd.qcut(
        data["actual_electricity"].rank(method="first"),
        q=4,
        labels=["Q1_Low", "Q2", "Q3", "Q4_High"]
    )

    for model_name in MODELS:

        prediction_col = f"{model_name}_prediction"

        temp = data[
            [
                "target_timestamp",
                "target_hour",
                "actual_electricity",
                "load_band"
            ]
        ].copy()

        temp["predicted"] = data[prediction_col]

        temp["residual"] = (
            temp["actual_electricity"] - temp["predicted"]
        )

        temp["absolute_error"] = temp["residual"].abs()

        # Error analysis by hour
        by_hour = temp.groupby(
            "target_hour",
            observed=True
        ).agg(
            observations=("absolute_error", "size"),
            MAE_kWh=("absolute_error", "mean"),
            Mean_Residual_kWh=("residual", "mean")
        ).reset_index()

        by_hour["building"] = building
        by_hour["model"] = model_name

        hour_results.append(by_hour)

        # Error analysis by actual consumption level
        by_load = temp.groupby(
            "load_band",
            observed=True
        ).agg(
            observations=("absolute_error", "size"),
            Average_Actual_kWh=("actual_electricity", "mean"),
            MAE_kWh=("absolute_error", "mean"),
            Mean_Residual_kWh=("residual", "mean")
        ).reset_index()

        by_load["building"] = building
        by_load["model"] = model_name

        load_results.append(by_load)

        # Ten largest prediction errors
        top_errors = temp.nlargest(
            10, "absolute_error"
        ).copy()

        top_errors["building"] = building
        top_errors["model"] = model_name

        extreme_results.append(top_errors)

        print("\nMODEL:", model_name)

        print("\nHighest-error hours:")

        print(
            by_hour.nlargest(3, "MAE_kWh")[
                ["target_hour", "MAE_kWh", "observations"]
            ].round(3).to_string(index=False)
        )

        print("\nError by consumption level:")

        print(
            by_load[
                ["load_band", "Average_Actual_kWh", "MAE_kWh"]
            ].round(3).to_string(index=False)
        )


# Save combined results
hour_df = pd.concat(hour_results, ignore_index=True)

load_df = pd.concat(load_results, ignore_index=True)

extreme_df = pd.concat(extreme_results, ignore_index=True)

hour_df.to_csv(
    RESULT_DIR / "bdg2_error_by_hour.csv",
    index=False
)

load_df.to_csv(
    RESULT_DIR / "bdg2_error_by_load_level.csv",
    index=False
)

extreme_df.to_csv(
    RESULT_DIR / "bdg2_largest_prediction_errors.csv",
    index=False
)

print("\n" + "=" * 70)
print("ERROR PATTERN ANALYSIS COMPLETED")

print("Saved:")
print("bdg2_error_by_hour.csv")
print("bdg2_error_by_load_level.csv")
print("bdg2_largest_prediction_errors.csv")
