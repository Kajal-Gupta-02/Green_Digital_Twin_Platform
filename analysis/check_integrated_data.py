
from pathlib import Path
import pandas as pd

PROJECT_DIR = Path(__file__).resolve().parents[1]

FILE = (
    PROJECT_DIR
    / "data"
    / "processed"
    / "academic_energy_weather_hourly.csv"
)

df = pd.read_csv(FILE, parse_dates=["time"])

energy = df["academic_power_w"]

print("\n--- ENERGY DATA QUALITY CHECK ---")

# 1. Missing energy readings
print("\n1. Missing Academic readings:")
print("Count:", energy.isna().sum())
print("Percentage:", round(energy.isna().mean() * 100, 2), "%")

# 2. Zero readings
print("\n2. Zero power readings:")
print("Count:", (energy == 0).sum())

# 3. Negative readings
print("\n3. Negative power readings:")
print("Count:", (energy < 0).sum())

# 4. Missing periods
missing = energy.isna()

groups = missing.ne(missing.shift()).cumsum()

missing_periods = (
    df.loc[missing]
    .groupby(groups[missing])
    .agg(
        start=("time", "min"),
        end=("time", "max"),
        missing_hours=("time", "size")
    )
    .sort_values("missing_hours", ascending=False)
)

print("\n4. Longest missing periods:")
print(missing_periods.head(15).to_string(index=False))

# 5. Zero readings by year
print("\n5. Zero readings by year:")
print(
    df.loc[energy == 0]
    .groupby(df.loc[energy == 0, "time"].dt.year)
    .size()
)

# 6. Energy statistics
print("\n6. Energy statistics:")
print(energy.describe())

print("\n--- QUALITY CHECK COMPLETED ---")
