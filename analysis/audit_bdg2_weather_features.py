
from pathlib import Path
import pandas as pd

PROJECT_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = PROJECT_DIR / "data" / "processed" / "bdg2"

FILES = [
    "Robin_education_Zenia.csv",
    "Lamb_industrial_Carla.csv",
    "Hog_education_Donnie.csv"
]

WEATHER_FEATURES = [
    "airTemperature",
    "cloudCoverage",
    "dewTemperature",
    "precipDepth1HR",
    "precipDepth6HR",
    "seaLvlPressure",
    "windDirection",
    "windSpeed"
]

reports = []

for filename in FILES:

    path = DATA_DIR / filename
    df = pd.read_csv(path)

    building = filename.replace(".csv", "")

    print("\n" + "=" * 65)
    print("BUILDING:", building)
    print("Total rows:", len(df))

    for feature in WEATHER_FEATURES:

        if feature not in df.columns:
            continue

        missing = df[feature].isna().sum()
        available = df[feature].notna().sum()

        missing_pct = missing / len(df) * 100
        available_pct = available / len(df) * 100

        reports.append({
            "building": building,
            "feature": feature,
            "available_rows": available,
            "missing_rows": missing,
            "availability_percent": round(available_pct, 2),
            "missing_percent": round(missing_pct, 2)
        })

        print(
            f"{feature:20} "
            f"Available: {available:6} "
            f"Missing: {missing:6} "
            f"Coverage: {available_pct:6.2f}%"
        )

    core = [
        "airTemperature",
        "dewTemperature",
        "windSpeed"
    ]

    core_available = df[core].notna().all(axis=1).sum()

    print("\nCore weather complete rows:", core_available)
    print(
        "Core weather coverage:",
        round(core_available / len(df) * 100, 2),
        "%"
    )

report = pd.DataFrame(reports)

output = DATA_DIR / "bdg2_weather_feature_coverage.csv"
report.to_csv(output, index=False)

print("\n" + "=" * 65)
print("AUDIT COMPLETED")
print("Report saved:", output)
