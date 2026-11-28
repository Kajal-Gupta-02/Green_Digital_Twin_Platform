
from pathlib import Path
import argparse
import pandas as pd

PROJECT_DIR = Path(__file__).resolve().parents[1]

DEFAULT_DATASET = PROJECT_DIR / "data" / "raw" / "all_buildings_power.csv"
DEFAULT_OUTPUT = PROJECT_DIR / "public" / "data" / "monthly_building_energy.csv"

BUILDING_COLUMNS = [
    "Academic",
    "Boys_main",
    "Boys_backup",
    "Facilities",
    "Girls_main",
    "Girls_backup",
    "Lecture",
    "Library",
    "Mess",
]

CHUNK_SIZE = 200_000


def convert_timestamps(timestamp_column):
    """
    Convert timestamps correctly.

    Numeric timestamps are detected as Unix seconds,
    milliseconds, microseconds or nanoseconds.
    Text timestamps are parsed as datetime values.
    """

    numeric = pd.to_numeric(
        timestamp_column,
        errors="coerce"
    )

    numeric_ratio = numeric.notna().mean()

    if numeric_ratio > 0.95:
        median_value = numeric.dropna().abs().median()

        if median_value < 1e11:
            unit = "s"
        elif median_value < 1e14:
            unit = "ms"
        elif median_value < 1e17:
            unit = "us"
        else:
            unit = "ns"

        print(f"Detected numeric timestamp unit: {unit}")

        timestamps = pd.to_datetime(
            numeric,
            unit=unit,
            errors="coerce",
            utc=True
        )

    else:
        timestamps = pd.to_datetime(
            timestamp_column,
            errors="coerce",
            utc=True
        )

    return timestamps.dt.tz_convert("Asia/Kolkata")


def main():
    parser = argparse.ArgumentParser(
        description="Generate monthly building-wise energy consumption data."
    )
    parser.add_argument(
        "--input",
        type=Path,
        default=DEFAULT_DATASET,
        help="Path to all_buildings_power.csv"
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=DEFAULT_OUTPUT,
        help="Output path for monthly_building_energy.csv"
    )

    args = parser.parse_args()

    dataset_file = args.input.expanduser().resolve()
    output_file = args.output.expanduser().resolve()

    if not dataset_file.exists():
        raise FileNotFoundError(
            f"Dataset not found: {dataset_file}\n"
            "Place the CSV in data/raw/ or provide its path using --input."
        )

    output_file.parent.mkdir(parents=True, exist_ok=True)

    monthly_totals = {}

    print("Starting monthly energy aggregation...")

    for chunk_number, chunk in enumerate(
        pd.read_csv(
            dataset_file,
            usecols=["timestamp", *BUILDING_COLUMNS],
            chunksize=CHUNK_SIZE
        ),
        start=1
    ):
        timestamps = convert_timestamps(chunk["timestamp"])
        month_keys = timestamps.dt.strftime("%Y-%m")

        for building in BUILDING_COLUMNS:
            power = pd.to_numeric(
                chunk[building],
                errors="coerce"
            )

            # One-minute power reading (W) to energy (kWh).
            energy_kwh = power / 60000

            valid = timestamps.notna() & energy_kwh.notna()

            if not valid.any():
                continue

            grouped = energy_kwh[valid].groupby(
                month_keys[valid]
            ).sum()

            for month, value in grouped.items():
                key = (month, building)

                monthly_totals[key] = (
                    monthly_totals.get(key, 0.0)
                    + float(value)
                )

        print(f"Processed chunk {chunk_number}...")

    if not monthly_totals:
        raise ValueError(
            "No valid monthly energy values were generated."
        )

    output_rows = [
        {
            "month": month,
            "building": building,
            "energy_kwh": energy
        }
        for (month, building), energy in monthly_totals.items()
    ]

    result = pd.DataFrame(output_rows)

    result = result.sort_values(
        ["month", "building"]
    )

    # Validate expected dataset date range.
    first_month = result["month"].min()
    last_month = result["month"].max()

    if first_month < "2013-08" or last_month > "2017-12":
        raise ValueError(
            f"Unexpected date range: {first_month} to {last_month}. "
            "Please verify the timestamp format and unit."
        )

    result["energy_kwh"] = result["energy_kwh"].round(4)

    result.to_csv(output_file, index=False)

    print("\nMonthly energy CSV created successfully!")
    print(f"Output: {output_file}")
    print(f"Rows generated: {len(result):,}")
    print(f"Buildings: {result['building'].nunique()}")
    print(f"Months: {result['month'].nunique()}")
    print(f"Date range: {first_month} to {last_month}")

    print("\nPreview:")
    print(result.head(12).to_string(index=False))


if __name__ == "__main__":
    main()
