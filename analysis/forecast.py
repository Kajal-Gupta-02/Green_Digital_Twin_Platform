
from pathlib import Path
import argparse
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, r2_score

PROJECT_DIR = Path(__file__).resolve().parents[1]
DEFAULT_DATASET = PROJECT_DIR / "data" / "raw" / "all_buildings_power.csv"
DEFAULT_OUTPUT_DIR = PROJECT_DIR / "public" / "data"

TARGET_COLUMN = "Academic"
RANDOM_STATE = 42


def build_feature_row(history, timestamp):
    """Build features using only values available before the forecast hour."""
    return {
        "hour": timestamp.hour,
        "weekday": timestamp.dayofweek,
        "month": timestamp.month,
        "lag_1": history[-1],
        "lag_2": history[-2],
        "lag_3": history[-3],
        "lag_24": history[-24],
        "lag_168": history[-168],
        "rolling_mean_3": float(np.mean(history[-3:])),
        "rolling_mean_24": float(np.mean(history[-24:])),
        "rolling_mean_168": float(np.mean(history[-168:])),
    }


FEATURES = [
    "hour", "weekday", "month",
    "lag_1", "lag_2", "lag_3", "lag_24", "lag_168",
    "rolling_mean_3", "rolling_mean_24", "rolling_mean_168",
]


def main():
    parser = argparse.ArgumentParser(
        description="Train and evaluate the hourly Academic building forecast model."
    )
    parser.add_argument(
        "--input",
        type=Path,
        default=DEFAULT_DATASET,
        help="Path to all_buildings_power.csv"
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=DEFAULT_OUTPUT_DIR,
        help="Folder for forecast output CSV files."
    )
    args = parser.parse_args()

    dataset_file = args.input.expanduser().resolve()
    output_dir = args.output_dir.expanduser().resolve()

    if not dataset_file.exists():
        raise FileNotFoundError(
            f"Dataset not found: {dataset_file}\n"
            "Place the CSV in data/raw/ or provide its path using --input."
        )

    output_dir.mkdir(parents=True, exist_ok=True)

    print("Loading I-BLEND dataset...")
    df = pd.read_csv(
        dataset_file,
        usecols=["timestamp", TARGET_COLUMN]
    )
    df = df.dropna(subset=["timestamp", TARGET_COLUMN]).copy()

    # Convert Unix timestamps to Indian Standard Time.
    df["timestamp"] = pd.to_datetime(
        df["timestamp"], unit="s", utc=True
    ).dt.tz_convert("Asia/Kolkata")

    df = df.sort_values("timestamp").set_index("timestamp")

    print("Aggregating one-minute readings into hourly average power...")
    hourly_target = df[TARGET_COLUMN].resample("h").mean()

    # Fill only short gaps in the historical lag-feature series.
    history_series = hourly_target.ffill(limit=3)

    feature_rows = []
    target_values = []
    target_timestamps = []

    values = history_series.to_numpy(dtype=float)
    target_array = hourly_target.to_numpy(dtype=float)
    timestamps = hourly_target.index

    for i in range(168, len(hourly_target)):
        if not np.isfinite(target_array[i]):
            continue

        history = values[i - 168:i]

        if len(history) != 168 or not np.isfinite(history).all():
            continue

        feature_rows.append(
            build_feature_row(history, timestamps[i])
        )
        target_values.append(target_array[i])
        target_timestamps.append(timestamps[i])

    model_data = pd.DataFrame(feature_rows)
    model_data["target_power_w"] = target_values
    model_data["timestamp"] = target_timestamps
    model_data = (
        model_data.sort_values("timestamp")
        .reset_index(drop=True)
    )

    if len(model_data) < 500:
        raise ValueError(
            "Not enough valid hourly records to train the lag-based model. "
            "Check dataset timestamps and missing values."
        )

    X = model_data[FEATURES]
    y = model_data["target_power_w"]

    split_index = int(len(model_data) * 0.80)

    X_train = X.iloc[:split_index]
    X_test = X.iloc[split_index:]
    y_train = y.iloc[:split_index]
    y_test = y.iloc[split_index:]

    print("\n===== CHRONOLOGICAL VALIDATION =====")
    print("Valid hourly records:", len(model_data))
    print("Training records:", len(X_train))
    print("Testing records:", len(X_test))
    print("Test period starts:", model_data["timestamp"].iloc[split_index])

    model = RandomForestRegressor(
        n_estimators=150,
        min_samples_leaf=3,
        max_features=0.9,
        random_state=RANDOM_STATE,
        n_jobs=-1,
    )

    print("\nTraining lag-based Random Forest...")
    model.fit(X_train, y_train)
    test_predictions = model.predict(X_test)

    mae = mean_absolute_error(y_test, test_predictions)
    r2 = r2_score(y_test, test_predictions)

    print("\n===== LAG-BASED MODEL RESULTS =====")
    print("MAE (Watts):", round(mae, 2))
    print("R2 Score:", round(r2, 4))

    test_results = pd.DataFrame({
        "timestamp": model_data["timestamp"].iloc[split_index:].astype(str).values,
        "actual_power_w": y_test.to_numpy(),
        "predicted_power_w": np.round(test_predictions, 2),
    })

    test_results.to_csv(
        output_dir / "academic_forecast_test.csv",
        index=False
    )

    metrics = pd.DataFrame([{
        "model": "Hourly Random Forest with lag features",
        "aggregation": "Hourly average power",
        "training_records": len(X_train),
        "testing_records": len(X_test),
        "test_start": str(model_data["timestamp"].iloc[split_index]),
        "mae_w": round(mae, 2),
        "r2": round(r2, 4),
    }])

    metrics.to_csv(
        output_dir / "forecast_model_metrics.csv",
        index=False
    )

    print("\nTraining final model on all valid hourly records...")

    final_model = RandomForestRegressor(
        n_estimators=150,
        min_samples_leaf=3,
        max_features=0.9,
        random_state=RANDOM_STATE,
        n_jobs=-1,
    )

    final_model.fit(X, y)

    # Recursive seven-day forecast.
    last_observed_timestamp = hourly_target.last_valid_index()

    if last_observed_timestamp is None:
        raise ValueError("No valid Academic power readings were found.")

    forecast_start = (
        last_observed_timestamp.floor("h") + pd.Timedelta(hours=1)
    )

    future_timestamps = pd.date_range(
        start=forecast_start,
        periods=7 * 24,
        freq="h",
    )

    history = (
        history_series.loc[:last_observed_timestamp]
        .tail(168)
        .to_numpy(dtype=float)
    )

    if len(history) < 168 or not np.isfinite(history).all():
        raise ValueError(
            "The latest 168 hours contain insufficient valid history "
            "for forecasting."
        )

    future_predictions = []

    for future_timestamp in future_timestamps:
        feature_values = build_feature_row(
            history,
            future_timestamp
        )

        feature_frame = pd.DataFrame(
            [feature_values]
        )[FEATURES]

        predicted_power = float(
            final_model.predict(feature_frame)[0]
        )

        predicted_power = max(0.0, predicted_power)
        future_predictions.append(predicted_power)

        history = np.append(
            history,
            predicted_power
        )[-168:]

    forecast_output = pd.DataFrame({
        "timestamp": future_timestamps.astype(str),
        "predicted_power_w": np.round(future_predictions, 2),
    })

    forecast_output.to_csv(
        output_dir / "academic_forecast.csv",
        index=False
    )

    print("\nSaved forecast files to:", output_dir)
    print(" - academic_forecast.csv")
    print(" - academic_forecast_test.csv")
    print(" - forecast_model_metrics.csv")
    print("\nForecast starts:", future_timestamps[0])
    print("Forecast ends:", future_timestamps[-1])
    print("\nForecasting process completed.")


if __name__ == "__main__":
    main()
