
from pathlib import Path

import pandas as pd
import numpy as np

from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import (
    mean_absolute_error,
    mean_squared_error,
    r2_score
)

PROJECT_DIR = Path(__file__).resolve().parents[1]

DATA_DIR = (
    PROJECT_DIR / "data" / "processed" /
    "bdg2" / "model_ready"
)

OUTPUT_DIR = (
    PROJECT_DIR / "data" / "processed" /
    "bdg2" / "model_results"
)

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

BUILDING = "Lamb_industrial_Carla"

ENERGY_FEATURES = [
    "electricity_current",
    "electricity_lag_1h",
    "electricity_lag_24h",
    "electricity_lag_168h",
    "target_hour",
    "target_dayofweek",
    "target_month",
    "target_is_weekend"
]

input_file = DATA_DIR / f"{BUILDING}_model_ready.csv"

df = pd.read_csv(input_file)

df["target_timestamp"] = pd.to_datetime(
    df["target_timestamp"]
)

df = df.sort_values(
    "target_timestamp"
).reset_index(drop=True)

# Weekday at 6 AM
df["weekday_morning_transition"] = (
    (df["target_dayofweek"] < 5) &
    (df["target_hour"] == 6)
).astype(int)

# Weekday at 7 AM
df["weekday_7am"] = (
    (df["target_dayofweek"] < 5) &
    (df["target_hour"] == 7)
).astype(int)

train = df[df["split"] == "train"].copy()
test = df[df["split"] == "test"].copy()

if train.empty or test.empty:
    raise ValueError("Train or test data is empty.")

# Four controlled experiments
MODEL_FEATURES = {
    "Energy_Only": ENERGY_FEATURES,

    "Energy_Only_6AM": (
        ENERGY_FEATURES +
        ["weekday_morning_transition"]
    ),

    "Energy_Only_7AM": (
        ENERGY_FEATURES +
        ["weekday_7am"]
    ),

    "Energy_Only_6AM_7AM": (
        ENERGY_FEATURES +
        [
            "weekday_morning_transition",
            "weekday_7am"
        ]
    )
}

actual = test["target_electricity"].to_numpy()

hour_masks = {
    "6AM": test["target_hour"].to_numpy() == 6,
    "7AM": test["target_hour"].to_numpy() == 7
}

predictions_df = pd.DataFrame({
    "target_timestamp": test["target_timestamp"].values,
    "actual_electricity": actual,
    "target_hour": test["target_hour"].values,
    "weekday_morning_transition":
        test["weekday_morning_transition"].values,
    "weekday_7am": test["weekday_7am"].values
})

results = []

for model_name, features in MODEL_FEATURES.items():

    print("\n" + "=" * 60)
    print("Training:", model_name)

    model = RandomForestRegressor(
        n_estimators=300,
        max_features=1.0,
        min_samples_leaf=2,
        random_state=42,
        n_jobs=-1
    )

    model.fit(
        train[features],
        train["target_electricity"]
    )

    predicted = model.predict(test[features])

    overall_mae = mean_absolute_error(
        actual, predicted
    )

    overall_rmse = np.sqrt(
        mean_squared_error(actual, predicted)
    )

    overall_r2 = r2_score(actual, predicted)

    row = {
        "model": model_name,
        "features_count": len(features),
        "overall_MAE_kWh": overall_mae,
        "overall_RMSE_kWh": overall_rmse,
        "overall_R2": overall_r2
    }

    for hour_name, mask in hour_masks.items():

        hour_actual = actual[mask]
        hour_predicted = predicted[mask]

        row[f"{hour_name}_MAE_kWh"] = (
            mean_absolute_error(
                hour_actual, hour_predicted
            )
        )

        row[f"{hour_name}_RMSE_kWh"] = np.sqrt(
            mean_squared_error(
                hour_actual, hour_predicted
            )
        )

    results.append(row)

    predictions_df[f"{model_name}_prediction"] = predicted

    print(f"Overall MAE : {overall_mae:.4f}")
    print(f"Overall RMSE: {overall_rmse:.4f}")
    print(f"Overall R2  : {overall_r2:.4f}")
    print(f"6 AM MAE    : {row['6AM_MAE_kWh']:.4f}")
    print(f"7 AM MAE    : {row['7AM_MAE_kWh']:.4f}")

results_df = pd.DataFrame(results)

metrics_file = (
    OUTPUT_DIR /
    "lamb_morning_two_interactions_metrics.csv"
)

predictions_file = (
    OUTPUT_DIR /
    "lamb_morning_two_interactions_predictions.csv"
)

results_df.to_csv(metrics_file, index=False)

predictions_df.to_csv(
    predictions_file,
    index=False
)

print("\n" + "=" * 60)
print("FINAL COMPARISON")

print(results_df.round(4).to_string(index=False))

print("\nSaved files:")
print(metrics_file)
print(predictions_file)
