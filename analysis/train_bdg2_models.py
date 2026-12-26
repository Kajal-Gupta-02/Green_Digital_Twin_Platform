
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

BUILDINGS = [
    "Robin_education_Zenia",
    "Lamb_industrial_Carla",
    "Hog_education_Donnie"
]

# Common electricity and calendar features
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

# Three experiments
MODEL_FEATURES = {
    "Energy_Only": ENERGY_FEATURES,

    "Energy_Temperature": (
        ENERGY_FEATURES +
        ["airTemperature"]
    ),

    "Energy_Full_Weather": (
        ENERGY_FEATURES +
        [
            "airTemperature",
            "dewTemperature",
            "windSpeed"
        ]
    )
}

all_metrics = []
all_predictions = []
all_importances = []

for building in BUILDINGS:

    print("\n" + "=" * 65)
    print("BUILDING:", building)

    input_file = (
        DATA_DIR / f"{building}_model_ready.csv"
    )

    df = pd.read_csv(input_file)

    df["target_timestamp"] = pd.to_datetime(
        df["target_timestamp"]
    )

    df = df.sort_values(
        "target_timestamp"
    ).reset_index(drop=True)

    train = df[df["split"] == "train"].copy()
    test = df[df["split"] == "test"].copy()

    if train.empty or test.empty:
        raise ValueError(
            f"Missing train/test observations: {building}"
        )

    actual = test["target_electricity"].to_numpy()

    building_predictions = pd.DataFrame({
        "building": building,
        "target_timestamp": test["target_timestamp"].values,
        "actual_electricity": actual
    })

    for model_name, features in MODEL_FEATURES.items():

        print("\nTraining:", model_name)

        X_train = train[features]
        y_train = train["target_electricity"]

        X_test = test[features]

        model = RandomForestRegressor(
            n_estimators=300,
            max_features=1.0,
            min_samples_leaf=2,
            random_state=42,
            n_jobs=-1
        )

        model.fit(X_train, y_train)

        predictions = model.predict(X_test)

        mae = mean_absolute_error(
            actual, predictions
        )

        rmse = np.sqrt(
            mean_squared_error(actual, predictions)
        )

        r2 = r2_score(
            actual, predictions
        )

        all_metrics.append({
            "building": building,
            "model": model_name,
            "features_count": len(features),
            "train_rows": len(train),
            "test_rows": len(test),
            "MAE_kWh": mae,
            "RMSE_kWh": rmse,
            "R2": r2
        })

        prediction_column = f"{model_name}_prediction"

        building_predictions[
            prediction_column
        ] = predictions

        # Feature importance
        for feature, importance in zip(
            features, model.feature_importances_
        ):
            all_importances.append({
                "building": building,
                "model": model_name,
                "feature": feature,
                "importance": importance
            })

        print(f"MAE  : {mae:.4f} kWh")
        print(f"RMSE : {rmse:.4f} kWh")
        print(f"R2   : {r2:.4f}")

    # Save predictions for this building
    prediction_file = (
        OUTPUT_DIR / f"{building}_predictions.csv"
    )

    building_predictions.to_csv(
        prediction_file,
        index=False
    )

    all_predictions.append(building_predictions)

    print("\nSaved predictions:", prediction_file)

# Save combined metrics
metrics_df = pd.DataFrame(all_metrics)

metrics_file = OUTPUT_DIR / "bdg2_model_metrics.csv"

metrics_df.to_csv(
    metrics_file,
    index=False
)

# Save combined predictions
predictions_df = pd.concat(
    all_predictions,
    ignore_index=True
)

predictions_file = (
    OUTPUT_DIR / "bdg2_all_predictions.csv"
)

predictions_df.to_csv(
    predictions_file,
    index=False
)

# Save feature importance
importance_df = pd.DataFrame(all_importances)

importance_file = (
    OUTPUT_DIR / "bdg2_feature_importance.csv"
)

importance_df.to_csv(
    importance_file,
    index=False
)

print("\n" + "=" * 65)
print("FINAL MODEL COMPARISON")
print(
    metrics_df.round(4).to_string(index=False)
)

print("\nAll experiments completed.")

print("\nSaved files:")
print(metrics_file)
print(predictions_file)
print(importance_file)
