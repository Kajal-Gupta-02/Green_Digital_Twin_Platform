
from pathlib import Path
import pandas as pd
import numpy as np

PROJECT_DIR = Path(__file__).resolve().parents[1]

DATA_DIR = PROJECT_DIR / "data" / "processed" / "bdg2"
OUTPUT_DIR = DATA_DIR / "model_ready"

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

BUILDINGS = [
    "Robin_education_Zenia",
    "Lamb_industrial_Carla",
    "Hog_education_Donnie"
]

WEATHER_FEATURES = [
    "airTemperature",
    "dewTemperature",
    "windSpeed"
]

LAG_FEATURES = [
    "electricity_current",
    "electricity_lag_1h",
    "electricity_lag_24h",
    "electricity_lag_168h"
]

REQUIRED_FEATURES = (
    LAG_FEATURES + WEATHER_FEATURES
)

summaries = []

for building in BUILDINGS:

    print("\n" + "=" * 60)
    print("BUILDING:", building)

    input_file = DATA_DIR / f"{building}.csv"

    df = pd.read_csv(input_file)

    df["timestamp"] = pd.to_datetime(
        df["timestamp"]
    )

    df = df.sort_values(
        "timestamp"
    ).reset_index(drop=True)

    if df["timestamp"].duplicated().any():
        raise ValueError(
            f"Duplicate timestamps in {building}"
        )

    if not df["timestamp"].diff().dropna().eq(
        pd.Timedelta(hours=1)
    ).all():
        raise ValueError(
            f"Non-hourly electricity timestamps in {building}"
        )

    df["electricity"] = pd.to_numeric(
        df["electricity"],
        errors="coerce"
    )

    # Target: next hour electricity
    df["target_timestamp"] = (
        df["timestamp"] + pd.Timedelta(hours=1)
    )

    df["target_electricity"] = (
        df["electricity"].shift(-1)
    )

    # Historical electricity features
    df["electricity_current"] = df["electricity"]

    df["electricity_lag_1h"] = (
        df["electricity"].shift(1)
    )

    df["electricity_lag_24h"] = (
        df["electricity"].shift(24)
    )

    df["electricity_lag_168h"] = (
        df["electricity"].shift(168)
    )

    # Calendar features known at prediction time
    target_time = df["target_timestamp"]

    df["target_hour"] = target_time.dt.hour
    df["target_dayofweek"] = target_time.dt.dayofweek
    df["target_month"] = target_time.dt.month

    df["target_is_weekend"] = (
        target_time.dt.dayofweek >= 5
    ).astype(int)

    # Keep same complete observations for all models
    required = (
        REQUIRED_FEATURES
        + [
            "target_electricity",
            "target_timestamp"
        ]
    )

    model_df = df.dropna(
        subset=required
    ).copy()

    model_df = model_df.replace(
        [np.inf, -np.inf],
        np.nan
    )

    model_df = model_df.dropna(
        subset=required
    )

    model_df = model_df.reset_index(drop=True)

    if len(model_df) < 1000:
        raise ValueError(
            f"Insufficient model rows for {building}"
        )

    # Chronological 80:20 split
    split_index = int(len(model_df) * 0.80)

    model_df["split"] = "train"

    model_df.loc[
        split_index:, "split"
    ] = "test"

    train = model_df.iloc[:split_index]
    test = model_df.iloc[split_index:]

    # Save model-ready dataset
    output_file = (
        OUTPUT_DIR / f"{building}_model_ready.csv"
    )

    model_df.to_csv(
        output_file,
        index=False
    )

    summaries.append({
        "building": building,
        "total_model_rows": len(model_df),
        "train_rows": len(train),
        "test_rows": len(test),
        "train_target_start": train["target_timestamp"].min(),
        "train_target_end": train["target_timestamp"].max(),
        "test_target_start": test["target_timestamp"].min(),
        "test_target_end": test["target_timestamp"].max()
    })

    print("Model-ready rows:", len(model_df))
    print("Training rows:", len(train))
    print("Testing rows:", len(test))

    print(
        "Training target range:",
        train["target_timestamp"].min(),
        "to",
        train["target_timestamp"].max()
    )

    print(
        "Testing target range:",
        test["target_timestamp"].min(),
        "to",
        test["target_timestamp"].max()
    )

    print(
        "Missing required values:",
        model_df[required].isna().sum().sum()
    )

    print("Saved:", output_file)

# Save combined split summary
summary_df = pd.DataFrame(summaries)

summary_file = OUTPUT_DIR / "bdg2_split_summary.csv"

summary_df.to_csv(
    summary_file,
    index=False
)

print("\n" + "=" * 60)
print("ALL MODEL-READY DATASETS CREATED")
print(summary_df.to_string(index=False))
print("\nSummary saved:", summary_file)
