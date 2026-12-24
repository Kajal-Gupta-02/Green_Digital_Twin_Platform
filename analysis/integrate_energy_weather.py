
from pathlib import Path

import pandas as pd


# --------------------------------------------------
# 1. PROJECT PATHS
# --------------------------------------------------

PROJECT_DIR = Path(__file__).resolve().parents[1]

ENERGY_FILE = Path(
    r"C:\Users\Lenovo\OneDrive\Desktop\DATASETS\energy_dataset_I-Blend\energy_dataset\all_buildings_power.csv"
)

WEATHER_FILE = (
    PROJECT_DIR
    / "data"
    / "raw"
    / "iiit_delhi_weather_hourly.csv"
)

OUTPUT_DIR = PROJECT_DIR / "data" / "processed"

OUTPUT_FILE = OUTPUT_DIR / "academic_energy_weather_hourly.csv"


# --------------------------------------------------
# 2. LOAD ENERGY DATA
# --------------------------------------------------

print("Loading I-BLEND energy dataset...")

energy = pd.read_csv(ENERGY_FILE)

required_columns = ["timestamp", "Academic"]

if not all(col in energy.columns for col in required_columns):
    raise ValueError(
        f"Energy dataset must contain: {required_columns}"
    )

# Original timestamps are Unix seconds.
energy["time"] = pd.to_datetime(
    energy["timestamp"],
    unit="s",
    utc=True
).dt.tz_convert("Asia/Kolkata")

energy["Academic"] = pd.to_numeric(
    energy["Academic"],
    errors="coerce"
)

# --------------------------------------------------
# 3. AGGREGATE MINUTE DATA TO HOURLY DATA
# --------------------------------------------------

print("Aggregating Academic energy to hourly averages...")

energy_hourly = (
    energy.set_index("time")["Academic"]
    .resample("h")
    .mean()
    .reset_index()
)

energy_hourly.rename(
    columns={"Academic": "academic_power_w"},
    inplace=True
)

print("Hourly energy records:", len(energy_hourly))


# --------------------------------------------------
# 4. LOAD WEATHER DATA
# --------------------------------------------------

print("Loading weather dataset...")

weather = pd.read_csv(
    WEATHER_FILE,
    parse_dates=["time"]
)

weather["time"] = pd.to_datetime(weather["time"])

weather_columns = [
    "temperature_2m",
    "relative_humidity_2m",
    "precipitation",
    "shortwave_radiation",
    "wind_speed_10m"
]

if not all(col in weather.columns for col in weather_columns):
    raise ValueError("One or more weather columns are missing.")


# --------------------------------------------------
# 5. MERGE USING TIMESTAMP
# --------------------------------------------------

print("Merging energy and weather data...")

combined = pd.merge(
    energy_hourly,
    weather,
    on="time",
    how="inner",
    validate="one_to_one"
)

combined = combined.sort_values("time").reset_index(drop=True)


# --------------------------------------------------
# 6. VALIDATION
# --------------------------------------------------

print("\n--- INTEGRATION VALIDATION ---")

print("Combined shape:", combined.shape)

print("\nMissing values:")
print(combined.isnull().sum())

print("\nDuplicate timestamps:")
print(combined["time"].duplicated().sum())

print("\nDate range:")
print("Start:", combined["time"].min())
print("End:", combined["time"].max())

print("\nEnergy statistics:")
print(combined["academic_power_w"].describe())


# --------------------------------------------------
# 7. SAVE OUTPUT
# --------------------------------------------------

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

combined.to_csv(OUTPUT_FILE, index=False)

print("\nINTEGRATION SUCCESSFUL")
print("Output file:", OUTPUT_FILE)
print("Total records:", len(combined))

print("\nFirst five rows:")
print(combined.head())
