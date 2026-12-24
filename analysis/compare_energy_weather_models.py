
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
# 2. LOAD AND PREPARE DATA
# --------------------------------------------------

df = pd.read_csv(INPUT_FILE, parse_dates=["time"])

df = df.sort_values("time").set_index("time")

print("\n--- ENERGY + WEATHER MODEL COMPARISON ---")
print("Original records:", len(df))

# --------------------------------------------------
# 3. CREATE TIME FEATURES
# --------------------------------------------------

df["hour"] = df.index.hour
df["day_of_week"] = df.index.dayofweek
df["month"] = df.index.month
df["day_of_year"] = df.index.dayofyear

# --------------------------------------------------
# 4. CREATE HISTORICAL ENERGY FEATURES
# --------------------------------------------------

target = "academic_power_w"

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
# 5. DEFINE MODEL FEATURES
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

weather_features = [
    "temperature_2m",
    "relative_humidity_2m",
    "precipitation",
    "shortwave_radiation",
    "wind_speed_10m"
]

combined_features = energy_features + weather_features

# --------------------------------------------------
# 6. PREPARE IDENTICAL VALID ROWS
# --------------------------------------------------

required_columns = [target] + combined_features

model_df = df[required_columns].replace(
    [np.inf, -np.inf], np.nan
).dropna()

print("\nValid modelling records:", len(model_df))
print("Excluded records:", len(df) - len(model_df))

# --------------------------------------------------
# 7. CHRONOLOGICAL TRAIN-TEST SPLIT
# --------------------------------------------------

split_index = int(len(model_df) * 0.80)

train = model_df.iloc[:split_index]
test = model_df.iloc[split_index:]

X_train_a = train[energy_features]
X_test_a = test[energy_features]

X_train_b = train[combined_features]
X_test_b = test[combined_features]

y_train = train[target]
y_test = test[target]

print("\nTraining records:", len(train))
print("Testing records:", len(test))
print("Test start:", test.index.min())
print("Test end:", test.index.max())

# --------------------------------------------------
# 8. MODEL CONFIGURATION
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
# 9. TRAIN MODEL A - ENERGY ONLY
# --------------------------------------------------

print("\nTraining Model A: Energy Only...")

model_a = create_model()
model_a.fit(X_train_a, y_train)

pred_a = model_a.predict(X_test_a)

# --------------------------------------------------
# 10. TRAIN MODEL B - ENERGY + WEATHER
# --------------------------------------------------

print("\nTraining Model B: Energy + Weather...")

model_b = create_model()
model_b.fit(X_train_b, y_train)

pred_b = model_b.predict(X_test_b)

# --------------------------------------------------
# 11. EVALUATION
# --------------------------------------------------

def evaluate_model(actual, predicted):

    return {
        "MAE_W": mean_absolute_error(actual, predicted),
        "RMSE_W": np.sqrt(
            mean_squared_error(actual, predicted)
        ),
        "R2": r2_score(actual, predicted)
    }


results = pd.DataFrame(
    [
        {
            "Model": "Energy Only",
            **evaluate_model(y_test, pred_a)
        },
        {
            "Model": "Energy + Weather",
            **evaluate_model(y_test, pred_b)
        }
    ]
)

print("\n--- MODEL PERFORMANCE ---")
print(results.to_string(index=False))

# --------------------------------------------------
# 12. CALCULATE IMPROVEMENT
# --------------------------------------------------

mae_a = results.loc[0, "MAE_W"]
mae_b = results.loc[1, "MAE_W"]

rmse_a = results.loc[0, "RMSE_W"]
rmse_b = results.loc[1, "RMSE_W"]

mae_improvement = ((mae_a - mae_b) / mae_a) * 100
rmse_improvement = ((rmse_a - rmse_b) / rmse_a) * 100

print("\n--- WEATHER IMPACT ---")
print(f"MAE improvement: {mae_improvement:.2f}%")
print(f"RMSE improvement: {rmse_improvement:.2f}%")

# --------------------------------------------------
# 13. SAVE RESULTS
# --------------------------------------------------

results.to_csv(
    OUTPUT_DIR / "energy_weather_model_comparison.csv",
    index=False
)

predictions = pd.DataFrame({
    "time": test.index,
    "actual_power_w": y_test.values,
    "energy_only_prediction_w": pred_a,
    "energy_weather_prediction_w": pred_b
})

predictions.to_csv(
    OUTPUT_DIR / "energy_weather_predictions.csv",
    index=False
)

# --------------------------------------------------
# 14. SAVE FEATURE IMPORTANCE
# --------------------------------------------------

importance = pd.DataFrame({
    "feature": combined_features,
    "importance": model_b.feature_importances_
}).sort_values("importance", ascending=False)

importance.to_csv(
    OUTPUT_DIR / "weather_model_feature_importance.csv",
    index=False
)

print("\n--- TOP 10 IMPORTANT FEATURES ---")
print(importance.head(10).to_string(index=False))

print("\nResults saved in:", OUTPUT_DIR)
print("\n--- COMPARISON COMPLETED ---")
