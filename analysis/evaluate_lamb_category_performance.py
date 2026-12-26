import pandas as pd
import numpy as np
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

pred_path = "data/processed/bdg2/model_results/lamb_morning_validation_predictions.csv"
daily_path = "data/processed/bdg2/model_results/lamb_validation_daily_classification.csv"

pred = pd.read_csv(pred_path)
daily = pd.read_csv(daily_path)

pred["target_timestamp"] = pd.to_datetime(pred["target_timestamp"])
daily["target_timestamp"] = pd.to_datetime(daily["target_timestamp"])

# Convert both date columns to the same Python date format
pred["date"] = pred["target_timestamp"].dt.date
daily["date"] = daily["target_timestamp"].dt.date

pred = pred.merge(
    daily[["date", "category"]],
    on="date",
    how="left",
    validate="many_to_one"
)

print("Missing categories:", pred["category"].isna().sum())

models = [
    "Energy_Only_prediction",
    "Energy_Only_6AM_prediction",
    "Energy_Only_7AM_prediction",
    "Energy_Only_6AM_7AM_prediction"
]

results = []

for category, group in pred.groupby("category"):
    actual = group["actual_electricity"]

    for model in models:
        predicted = group[model]

        results.append({
            "category": category,
            "model": model.replace("_prediction", ""),
            "observations": len(group),
            "MAE": mean_absolute_error(actual, predicted),
            "RMSE": np.sqrt(mean_squared_error(actual, predicted)),
            "R2": r2_score(actual, predicted)
        })

result = pd.DataFrame(results)

print("\n========== CATEGORY-WISE MODEL PERFORMANCE ==========")
print(result.round(4).to_string(index=False))

print("\n========== CATEGORY OBSERVATION COUNTS ==========")
print(
    pred.groupby("category")["actual_electricity"]
    .agg(["count", "mean", "median", "min", "max"])
    .round(3).to_string()
)

output = "data/processed/bdg2/model_results/lamb_category_wise_validation_metrics.csv"
result.to_csv(output, index=False)

print(f"\nSaved: {output}")
