
from pathlib import Path
import pandas as pd

PROJECT_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = PROJECT_DIR / "data" / "processed" / "bdg2"

files = [
    "Robin_education_Zenia.csv",
    "Lamb_industrial_Carla.csv",
    "Hog_education_Donnie.csv"
]

for filename in files:

    df = pd.read_csv(DATA_DIR / filename)

    energy = pd.to_numeric(
        df["electricity"], errors="coerce"
    )

    print("\n" + "=" * 55)
    print("BUILDING:", filename)
    print("Rows:", len(df))
    print("Missing:", energy.isna().sum())
    print("Zero readings:", (energy == 0).sum())
    print("Negative readings:", (energy < 0).sum())
    print("Unique values:", energy.nunique())

    print("\nElectricity statistics (kWh/hour):")
    print(energy.describe().round(3).to_string())

    print("\nMetadata:")
    for col in ["site_id", "primaryspaceusage", "sqm", "yearbuilt"]:
        if col in df.columns:
            print(f"{col}: {df[col].iloc[0]}")

print("\nELECTRICITY AUDIT COMPLETED")
