
from pathlib import Path

import pandas as pd
import numpy as np
from sklearn.metrics import mean_absolute_error, mean_squared_error

PROJECT_DIR = Path(__file__).resolve().parents[1]

DATA_DIR = (
    PROJECT_DIR / "data" / "processed" /
    "bdg2" / "model_ready"
)

RESULT_DIR = (
    PROJECT_DIR / "data" / "processed" /
    "bdg2" / "model_results"
)

BUILDING = "Lamb_industrial_Carla"

# --------------------------------------------------
# 1. Check interaction feature distribution
# --------------------------------------------------

model_data = pd.read_csv(
    DATA_DIR / f"{BUILDING}_model_ready.csv"
)

model_data["weekday_morning_transition"] = (
    (model_data["target_dayofweek"] < 5) &
    (model_data["target_hour"] == 6)
).astype(int)

print("\n" + "=" * 65)
print("INTERACTION FEATURE DISTRIBUTION")

for split_name, group in model_data.groupby("split"):

    positive = int(
        group["weekday_morning_transition"].sum()
    )

    six_am = group[group["target_hour"] == 6]

    print(f"\nSplit: {split_name}")
    print("Total rows:", len(group))
    print("6 AM observations:", len(six_am))
    print("Weekday 6 AM observations:", positive)
    print(
        "Weekend 6 AM observations:",
        len(six_am) - positive
    )
    print(
        "Interaction feature percentage:",
        round(positive / len(group) * 100, 3)
    )

# --------------------------------------------------
# 2. Load predictions
# --------------------------------------------------

pred_file = (
    RESULT_DIR /
    "lamb_morning_interaction_predictions.csv"
)

pred = pd.read_csv(pred_file)

pred["target_timestamp"] = pd.to_datetime(
    pred["target_timestamp"]
)

BASE = "Energy_Only_prediction"
INTERACTION = "Energy_Only_Morning_Interaction_prediction"

# --------------------------------------------------
# 3. Compare errors hour by hour
# --------------------------------------------------

hourly_results = []

for hour, group in pred.groupby("target_hour"):

    actual = group["actual_electricity"].to_numpy()

    base_prediction = group[BASE].to_numpy()
    interaction_prediction = group[INTERACTION].to_numpy()

    base_mae = mean_absolute_error(
        actual, base_prediction
    )

    interaction_mae = mean_absolute_error(
        actual, interaction_prediction
    )

    base_rmse = np.sqrt(
        mean_squared_error(actual, base_prediction)
    )

    interaction_rmse = np.sqrt(
        mean_squared_error(actual, interaction_prediction)
    )

    improvement = base_mae - interaction_mae

    improvement_pct = (
        improvement / base_mae * 100
        if base_mae != 0 else np.nan
    )

    hourly_results.append({
        "target_hour": hour,
        "observations": len(group),
        "Energy_Only_MAE": base_mae,
        "Interaction_MAE": interaction_mae,
        "MAE_improvement_kWh": improvement,
        "MAE_improvement_percent": improvement_pct,
        "Energy_Only_RMSE": base_rmse,
        "Interaction_RMSE": interaction_rmse
    })

hourly_df = pd.DataFrame(hourly_results)

print("\n" + "=" * 65)
print("HOUR-WISE ERROR COMPARISON")

print(
    hourly_df.round(3).to_string(index=False)
)

hourly_file = (
    RESULT_DIR /
    "lamb_morning_interaction_hourly_validation.csv"
)

hourly_df.to_csv(hourly_file, index=False)

# --------------------------------------------------
# 4. Separate weekday and weekend 6 AM errors
# --------------------------------------------------

six_am = pred[pred["target_hour"] == 6].copy()

print("\n" + "=" * 65)
print("6 AM WEEKDAY VS WEEKEND VALIDATION")

six_am_results = []

for interaction_value, group in six_am.groupby(
    "weekday_morning_transition"
):

    actual = group["actual_electricity"].to_numpy()

    base_prediction = group[BASE].to_numpy()
    interaction_prediction = group[INTERACTION].to_numpy()

    base_mae = mean_absolute_error(
        actual, base_prediction
    )

    interaction_mae = mean_absolute_error(
        actual, interaction_prediction
    )

    label = (
        "Weekday 6 AM"
        if interaction_value == 1
        else "Weekend 6 AM"
    )

    six_am_results.append({
        "group": label,
        "observations": len(group),
        "Energy_Only_MAE": base_mae,
        "Interaction_MAE": interaction_mae,
        "MAE_improvement_kWh": base_mae - interaction_mae
    })

    print("\n", label)
    print("Observations:", len(group))
    print(f"Energy Only MAE: {base_mae:.4f} kWh")
    print(f"Interaction MAE: {interaction_mae:.4f} kWh")

six_am_df = pd.DataFrame(six_am_results)

six_am_file = (
    RESULT_DIR /
    "lamb_morning_interaction_6am_validation.csv"
)

six_am_df.to_csv(six_am_file, index=False)

print("\n" + "=" * 65)
print("Validation files saved:")
print(hourly_file)
print(six_am_file)

print("\nValidation completed.")
