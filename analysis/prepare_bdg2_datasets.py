
from pathlib import Path
import pandas as pd

# Project paths
PROJECT_DIR = Path(__file__).resolve().parents[1]
RAW_DIR = PROJECT_DIR / "data" / "raw" / "bdg2"
OUTPUT_DIR = PROJECT_DIR / "data" / "processed" / "bdg2"

ELECTRICITY_FILE = RAW_DIR / "electricity_cleaned.csv"
WEATHER_FILE = RAW_DIR / "weather.csv"
METADATA_FILE = RAW_DIR / "metadata.csv"

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

# Selected buildings
BUILDINGS = [
    "Robin_education_Zenia",
    "Lamb_industrial_Carla",
    "Hog_education_Donnie"
]

print("Loading BDG2 datasets...")

electricity = pd.read_csv(
    ELECTRICITY_FILE,
    low_memory=False
)

weather = pd.read_csv(
    WEATHER_FILE,
    low_memory=False
)

metadata = pd.read_csv(
    METADATA_FILE,
    low_memory=False
)

electricity["timestamp"] = pd.to_datetime(
    electricity["timestamp"]
)

weather["timestamp"] = pd.to_datetime(
    weather["timestamp"]
)

# Basic metadata validation
if metadata["building_id"].duplicated().any():
    raise ValueError("Duplicate building IDs found in metadata.")

metadata = metadata.set_index("building_id")

# Weather processing for each selected building
for building_id in BUILDINGS:

    print("\n" + "=" * 55)
    print("Processing:", building_id)

    if building_id not in electricity.columns:
        raise ValueError(
            f"Electricity column not found: {building_id}"
        )

    if building_id not in metadata.index:
        raise ValueError(
            f"Building metadata not found: {building_id}"
        )

    meta = metadata.loc[building_id]

    site_id = meta["site_id"]
    timezone = meta["timezone"]

    # Extract electricity data
    energy = electricity[
        ["timestamp", building_id]
    ].copy()

    energy = energy.rename(
        columns={building_id: "electricity"}
    )

    energy["electricity"] = pd.to_numeric(
        energy["electricity"],
        errors="coerce"
    )

    if energy["timestamp"].duplicated().any():
        raise ValueError(
            f"Duplicate electricity timestamps: {building_id}"
        )

    # Extract weather for the building's site
    site_weather = weather[
        weather["site_id"] == site_id
    ].copy()

    site_weather = site_weather.sort_values(
        "timestamp"
    ).reset_index(drop=True)

    # Convert local weather timestamps to standard time
    localized = pd.DatetimeIndex(
        site_weather["timestamp"]
    ).tz_localize(
        timezone,
        ambiguous="infer",
        nonexistent="NaT"
    )

    utc_naive = (
        localized
        .tz_convert("UTC")
        .tz_localize(None)
    )

    # Standard UTC offset during winter
    standard_offset = pd.Timestamp(
        "2016-01-15"
    ).tz_localize(timezone).utcoffset()

    site_weather["standard_timestamp"] = (
        utc_naive + standard_offset
    )

    # Remove invalid timestamps
    site_weather = site_weather.dropna(
        subset=["standard_timestamp"]
    ).copy()

    # Verify normalized weather timestamps
    if site_weather["standard_timestamp"].duplicated().any():
        raise ValueError(
            f"Duplicate normalized weather timestamps: {building_id}"
        )

    # Remove original timestamp and site ID
    # Keep weather features and corrected timestamp
    weather_aligned = site_weather.drop(
        columns=["timestamp", "site_id"]
    ).rename(
        columns={"standard_timestamp": "timestamp"}
    )

    # Left join: preserve every electricity observation
    merged = energy.merge(
        weather_aligned,
        on="timestamp",
        how="left",
        validate="one_to_one"
    )

    # Add building metadata
    merged.insert(1, "building_id", building_id)
    merged.insert(2, "site_id", site_id)
    merged.insert(3, "timezone", timezone)

    metadata_fields = [
        "primaryspaceusage",
        "sub_primaryspaceusage",
        "sqm",
        "yearbuilt"
    ]

    for field in metadata_fields:
        if field in metadata.index.names:
            continue

        if field in meta.index:
            merged[field] = meta[field]

    # Sort and save
    merged = merged.sort_values(
        "timestamp"
    ).reset_index(drop=True)

    output_file = OUTPUT_DIR / f"{building_id}.csv"

    merged.to_csv(
        output_file,
        index=False
    )

    # Validation report
    weather_columns = [
        col for col in weather_aligned.columns
        if col != "timestamp"
    ]

    matched_rows = merged[
        weather_columns
    ].notna().any(axis=1).sum()

    print("Site:", site_id)
    print("Timezone:", timezone)
    print("Electricity rows:", len(energy))
    print("Merged rows:", len(merged))
    print("Matched weather rows:", matched_rows)
    print("Unmatched weather rows:", len(merged) - matched_rows)
    print("Duplicate timestamps:", merged["timestamp"].duplicated().sum())
    print("Missing electricity:", merged["electricity"].isna().sum())

    print("\nMissing weather values:")
    print(merged[weather_columns].isna().sum().to_string())

    print("\nDate range:")
    print(merged["timestamp"].min(), "to", merged["timestamp"].max())

    print("\nSaved:", output_file)

print("\n" + "=" * 55)
print("ALL THREE BDG2 DATASETS PROCESSED SUCCESSFULLY.")
print("Output folder:", OUTPUT_DIR)
