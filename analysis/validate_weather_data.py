
from pathlib import Path
import pandas as pd

PROJECT_DIR = Path(__file__).resolve().parents[1]

FILE = (
    PROJECT_DIR
    / "data"
    / "raw"
    / "iiit_delhi_weather_hourly.csv"
)

df = pd.read_csv(FILE, parse_dates=["time"])

print("\n--- WEATHER DATA VALIDATION ---")

print("\n1. Dataset shape:")
print(df.shape)

print("\n2. Column information:")
print(df.dtypes)

print("\n3. Missing values:")
print(df.isnull().sum())

print("\n4. Duplicate timestamps:")
print(df["time"].duplicated().sum())

print("\n5. Timestamp continuity:")
timestamps = df["time"].sort_values()
differences = timestamps.diff().dropna()

print("Non-hourly intervals:", (differences != pd.Timedelta(hours=1)).sum())

print("\n6. Statistical summary:")
print(df.drop(columns=["time"]).describe().round(2))

print("\n7. Date range:")
print("Start:", df["time"].min())
print("End:", df["time"].max())

print("\n--- VALIDATION COMPLETED ---")
