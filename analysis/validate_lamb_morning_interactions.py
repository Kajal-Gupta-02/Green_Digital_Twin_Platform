
from pathlib import Path

import pandas as pd
import numpy as np

from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

PROJECT_DIR = Path(__file__).resolve().parents[1]

DATA_DIR = PROJECT_DIR / "data" / "processed" / "bdg2" / "model_ready"
OUTPUT_DIR = PROJECT_DIR / "data" / "processed" / "bdg2" / "model_results"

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

# Load data
df = pd.read_csv(
    DATA_DIR / f"{BUILDING}_model_ready.csv"
)

df["target_timestamp"] = pd.to_datetime(
    df["target_timestamp"]
)

df = df.sort_values(
    "target_timestamp"
).reset_index(drop=True)

# Create interaction features
df["weekday_morning_transition"] = (
    (df["target_dayofweek"] < 5) &
    (df["target_hour"] == 6)
).astype(int)

df["weekday_7am"] = (
    (df["target_dayofweek"] < 5) &
    (df["target_hour"] == 7)
).astype(int)

# Use ONLY original training rows for this experiment
original_train = df[
    df["split"] == "train"
].copy().reset_index(drop=True)

# Chronological 70:30 split
split_index = int(len(original_train) * 0.70)

train = original_train.iloc[:split_index].copy()
validation = original_train.iloc[split_index:].copy()

if train.empty or validation.empty:
    raise ValueError("Training or validation data is empty.")

print("TRAINING PERIOD")
print("Rows:", len(train))
print("Start:", train["target_timestamp"].min())
print("End:", train["target_timestamp"].max())

print("\nVALIDATION PERIOD")
print("Rows:", len(validation))
print("Start:", validation["target_timestamp"].min())
print("End:", validation["target_timestamp"].max())

# Four controlled models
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

actual = validation["target_electricity"].to_numpy()

# Prediction output
predictions = pd.DataFrame({
    "target_timestamp": validation["target_timestamp"].values,
    "actual_electricity": actual,
    "target_hour": validation["target_hour"].values,
    "target_dayofweek": validation["target_dayofweek"].values
})

predictions["day_type"] = np.where(
    predictions["target_dayofweek"] < 5,
    "Weekday",
    "Weekend"
)

results = []
segment_results = []

# Validation masks
masks = {
    "Overall": np.ones(len(validation), dtype=bool),
    "6AM": validation["target_hour"].to_numpy() == 6,
    "7AM": validation["target_hour"].to_numpy() == 7,
    "6AM_Weekday": (
        (validation["target_hour"].to_numpy() == 6) &
        (validation["target_dayofweek"].to_numpy() < 5)
    ),
    "6AM_Weekend": (
        (validation["target_hour"].to_numpy() == 6) &
        (validation["target_dayofweek"].to_numpy() >= 5)
    ),
    "7AM_Weekday": (
        (validation["target_hour"].to_numpy() == 7) &
        (validation["target_dayofweek"].to_numpy() < 5)
    ),
    "7AM_Weekend": (
        (validation["target_hour"].to_numpy() == 7) &
        (validation["target_dayofweek"].to_numpy() >= 5)
    )
}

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

    predicted = model.predict(
        validation[features]
    )

    predictions[f"{model_name}_prediction"] = predicted

    for segment, mask in masks.items():

        if not mask.any():
            continue

        y_true = actual[mask]
        y_pred = predicted[mask]

        mae = mean_absolute_error(y_true, y_pred)

        rmse = np.sqrt(
            mean_squared_error(y_true, y_pred)
        )

        segment_results.append({
            "model": model_name,
            "segment": segment,
            "observations": int(mask.sum()),
            "MAE_kWh": mae,
            "RMSE_kWh": rmse
        })

        if segment == "Overall":
            results.append({
                "model": model_name,
                "features_count": len(features),
                "MAE_kWh": mae,
                "RMSE_kWh": rmse,
                "R2": r2_score(y_true, y_pred)
            })

    print(
        f"Validation MAE : "
        f"{results[-1]['MAE_kWh']:.4f} kWh"
    )

    print(
        f"Validation RMSE: "
        f"{results[-1]['RMSE_kWh']:.4f} kWh"
    )

# Save results separately
metrics_df = pd.DataFrame(results)
segments_df = pd.DataFrame(segment_results)

metrics_file = (
    OUTPUT_DIR / "lamb_morning_validation_metrics.csv"
)

segments_file = (
    OUTPUT_DIR / "lamb_morning_validation_segments.csv"
)

predictions_file = (
    OUTPUT_DIR / "lamb_morning_validation_predictions.csv"
)

metrics_df.to_csv(metrics_file, index=False)
segments_df.to_csv(segments_file, index=False)
predictions.to_csv(predictions_file, index=False)

print("\n" + "=" * 60)
print("OVERALL VALIDATION RESULTS")

print(
    metrics_df.round(4).to_string(index=False)
)

print("\nHOUR-WISE AND DAY-TYPE RESULTS")

print(
    segments_df.round(4).to_string(index=False)
)

print("\nSaved files:")
print(metrics_file)
print(segments_file)
print(predictions_file)
