
from pathlib import Path

import pandas as pd
import numpy as np

from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import (
    mean_absolute_error,
    mean_squared_error,
    r2_score
)

# --------------------------------------------------
# 1. PROJECT PATHS
# --------------------------------------------------

PROJECT_DIR = Path(__file__).resolve().parents[1]

INPUT_FILE = (
    PROJECT_DIR
    / "data"
    / "processed"
    / "academic_energy_weather_hourly.csv"
)

OUTPUT_DIR = PROJECT_DIR / "data" / "processed"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

# --------------------------------------------------
# 2. LOAD DATA
# --------------------------------------------------

df = pd.read_csv(INPUT_FILE, parse_dates=["time"])
df = df.sort_values("time").set_index("time")

target = "academic_power_w"

weather_features = [
    "temperature_2m",
    "relative_humidity_2m",
    "precipitation",
    "shortwave_radiation",
    "wind_speed_10m"
]

print("\n--- LAGGED WEATHER EXPERIMENT ---")
print("Original records:", len(df))

# --------------------------------------------------
# 3. TIME FEATURES
# --------------------------------------------------

df["hour"] = df.index.hour
df["day_of_week"] = df.index.dayofweek
df["month"] = df.index.month
df["day_of_year"] = df.index.dayofyear

# --------------------------------------------------
# 4. HISTORICAL ENERGY FEATURES
# --------------------------------------------------

for lag in [1, 2, 3, 24, 168]:
    df[f"power_lag_{lag}"] = df[target].shift(lag)

previous_power = df[target].shift(1)

for window in [3, 24, 168]:
    df[f"power_rolling_{window}"] = (
        previous_power
        .rolling(window=window, min_periods=window)
        .mean()
    )

# --------------------------------------------------
# 5. LAGGED WEATHER FEATURES
# --------------------------------------------------

lagged_weather_features = []

for feature in weather_features:

    for lag in [1, 24]:

        new_feature = f"{feature}_lag_{lag}"

        df[new_feature] = df[feature].shift(lag)

        lagged_weather_features.append(new_feature)

# --------------------------------------------------
# 6. DEFINE MODEL FEATURES
# --------------------------------------------------

energy_features = [
    "hour",
    "day_of_week",
    "month",
    "day_of_year",
    "power_lag_1",
    "power_lag_2",
    "power_lag_3",
    "power_lag_24",
    "power_lag_168",
    "power_rolling_3",
    "power_rolling_24",
    "power_rolling_168"
]

same_hour_weather_features = energy_features + weather_features

lagged_weather_model_features = (
    energy_features + lagged_weather_features
)

# --------------------------------------------------
# 7. COMMON VALID ROWS
# --------------------------------------------------

required_columns = list(dict.fromkeys(
    [target]
    + same_hour_weather_features
    + lagged_weather_model_features
))

model_df = (
    df[required_columns]
    .replace([np.inf, -np.inf], np.nan)
    .dropna()
)

print("\nValid common records:", len(model_df))
print("Excluded records:", len(df) - len(model_df))

# --------------------------------------------------
# 8. CHRONOLOGICAL SPLIT
# --------------------------------------------------

split_index = int(len(model_df) * 0.80)

train = model_df.iloc[:split_index]
test = model_df.iloc[split_index:]

y_train = train[target]
y_test = test[target]

print("\nTraining records:", len(train))
print("Testing records:", len(test))
print("Test start:", test.index.min())
print("Test end:", test.index.max())

# --------------------------------------------------
# 9. RANDOM FOREST CONFIGURATION
# --------------------------------------------------

def create_model():

    return RandomForestRegressor(
        n_estimators=200,
        max_depth=None,
        min_samples_leaf=2,
        random_state=42,
        n_jobs=-1
    )

# --------------------------------------------------
# 10. TRAIN AND EVALUATE MODELS
# --------------------------------------------------

def evaluate_model(name, features):

    print(f"\nTraining {name}...")

    model = create_model()

    model.fit(
        train[features],
        y_train
    )

    predictions = model.predict(test[features])

    metrics = {
        "Model": name,
        "MAE_W": mean_absolute_error(
            y_test, predictions
        ),
        "RMSE_W": np.sqrt(
            mean_squared_error(y_test, predictions)
        ),
        "R2": r2_score(y_test, predictions)
    }

    return model, predictions, metrics


# Model A: Energy only
model_a, pred_a, metrics_a = evaluate_model(
    "Energy Only",
    energy_features
)

# Model B: Energy + same-hour weather
model_b, pred_b, metrics_b = evaluate_model(
    "Energy + Same-Hour Weather",
    same_hour_weather_features
)

# Model C: Energy + lagged weather
model_c, pred_c, metrics_c = evaluate_model(
    "Energy + Lagged Weather",
    lagged_weather_model_features
)

# --------------------------------------------------
# 11. COMPARISON TABLE
# --------------------------------------------------

results = pd.DataFrame([
    metrics_a,
    metrics_b,
    metrics_c
])

print("\n--- THREE-MODEL PERFORMANCE ---")
print(results.to_string(index=False))

# --------------------------------------------------
# 12. IMPROVEMENT OVER ENERGY-ONLY MODEL
# --------------------------------------------------

baseline_mae = metrics_a["MAE_W"]
baseline_rmse = metrics_a["RMSE_W"]

print("\n--- IMPROVEMENT OVER ENERGY-ONLY MODEL ---")

for metrics in [metrics_b, metrics_c]:

    mae_change = (
        (baseline_mae - metrics["MAE_W"])
        / baseline_mae
    ) * 100

    rmse_change = (
        (baseline_rmse - metrics["RMSE_W"])
        / baseline_rmse
    ) * 100

    print(f"\n{metrics['Model']}")
    print(f"MAE improvement: {mae_change:.2f}%")
    print(f"RMSE improvement: {rmse_change:.2f}%")

# --------------------------------------------------
# 13. SAVE COMPARISON
# --------------------------------------------------

results.to_csv(
    OUTPUT_DIR / "three_model_comparison.csv",
    index=False
)

# --------------------------------------------------
# 14. SAVE PREDICTIONS
# --------------------------------------------------

predictions_df = pd.DataFrame({
    "time": test.index,
    "actual_power_w": y_test.values,
    "energy_only_prediction_w": pred_a,
    "same_hour_weather_prediction_w": pred_b,
    "lagged_weather_prediction_w": pred_c
})

predictions_df.to_csv(
    OUTPUT_DIR / "three_model_predictions.csv",
    index=False
)

# --------------------------------------------------
# 15. SAVE LAGGED WEATHER FEATURE IMPORTANCE
# --------------------------------------------------

importance = pd.DataFrame({
    "feature": lagged_weather_model_features,
    "importance": model_c.feature_importances_
}).sort_values(
    "importance",
    ascending=False
)

importance.to_csv(
    OUTPUT_DIR / "lagged_weather_feature_importance.csv",
    index=False
)

print("\n--- TOP 15 FEATURES IN MODEL C ---")
print(importance.head(15).to_string(index=False))

print("\nFiles saved in:", OUTPUT_DIR)
print("\n--- EXPERIMENT COMPLETED ---")
