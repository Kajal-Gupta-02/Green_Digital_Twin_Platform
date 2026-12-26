
from pathlib import Path
import pandas as pd
import numpy as np

from sklearn.ensemble import RandomForestRegressor
from sklearn.inspection import permutation_importance
from sklearn.metrics import mean_absolute_error

PROJECT_DIR = Path(__file__).resolve().parents[1]

BASE_DIR = PROJECT_DIR / "data" / "processed" / "bdg2"
MODEL_DIR = BASE_DIR / "model_ready"
RESULT_DIR = BASE_DIR / "model_results"

BUILDINGS = [
    "Robin_education_Zenia",
    "Lamb_industrial_Carla",
    "Hog_education_Donnie"
]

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

FEATURE_SETS = {
    "Energy_Only": ENERGY_FEATURES,

    "Energy_Temperature": (
        ENERGY_FEATURES + ["airTemperature"]
    ),

    "Energy_Full_Weather": (
        ENERGY_FEATURES
        + ["airTemperature", "dewTemperature", "windSpeed"]
    )
}

all_results = []

for building in BUILDINGS:

    print("\n" + "=" * 70)
    print("BUILDING:", building)

    data = pd.read_csv(
        MODEL_DIR / f"{building}_model_ready.csv"
    )

    train = data[data["split"] == "train"].copy()
    test = data[data["split"] == "test"].copy()

    y_train = train["target_electricity"]
    y_test = test["target_electricity"]

    for model_name, features in FEATURE_SETS.items():

        print("\nMODEL:", model_name)

        X_train = train[features]
        X_test = test[features]

        model = RandomForestRegressor(
            n_estimators=300,
            max_features=1.0,
            min_samples_leaf=2,
            random_state=42,
            n_jobs=-1
        )

        model.fit(X_train, y_train)

        original_predictions = model.predict(X_test)

        original_mae = mean_absolute_error(
            y_test,
            original_predictions
        )

        permutation = permutation_importance(
            model,
            X_test,
            y_test,
            scoring="neg_mean_absolute_error",
            n_repeats=10,
            random_state=42,
            n_jobs=-1
        )

        for i, feature in enumerate(features):

            mean_increase = permutation.importances_mean[i]
            std_increase = permutation.importances_std[i]

            all_results.append({
                "building": building,
                "model": model_name,
                "feature": feature,
                "baseline_MAE_kWh": original_mae,
                "MAE_increase_mean_kWh": mean_increase,
                "MAE_increase_std_kWh": std_increase
            })

        model_results = pd.DataFrame([
            {
                "feature": feature,
                "MAE_increase_mean_kWh":
                    permutation.importances_mean[i],
                "MAE_increase_std_kWh":
                    permutation.importances_std[i]
            }
            for i, feature in enumerate(features)
        ])

        model_results = model_results.sort_values(
            "MAE_increase_mean_kWh",
            ascending=False
        )

        print("Original MAE:", round(original_mae, 4))
        print(model_results.round(4).to_string(index=False))


# Save all permutation importance results
results_df = pd.DataFrame(all_results)

output_file = (
    RESULT_DIR / "bdg2_permutation_importance.csv"
)

results_df.to_csv(output_file, index=False)

print("\n" + "=" * 70)
print("PERMUTATION IMPORTANCE COMPLETED")

print("\nSaved:", output_file)
print("Total feature evaluations:", len(results_df))
