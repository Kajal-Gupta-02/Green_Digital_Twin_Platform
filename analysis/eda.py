
from pathlib import Path
import argparse
import pandas as pd
import matplotlib.pyplot as plt

PROJECT_DIR = Path(__file__).resolve().parents[1]
DEFAULT_DATASET = PROJECT_DIR / "data" / "raw" / "all_buildings_power.csv"

BUILDING_COLUMNS = [
    "Academic",
    "Boys_main",
    "Boys_backup",
    "Facilities",
    "Girls_main",
    "Girls_backup",
    "Lecture",
    "Library",
    "Mess"
]


def main():
    parser = argparse.ArgumentParser(
        description="Exploratory Data Analysis of I-BLEND building energy data."
    )
    parser.add_argument(
        "--input",
        type=Path,
        default=DEFAULT_DATASET,
        help="Path to all_buildings_power.csv"
    )
    args = parser.parse_args()

    dataset_file = args.input.expanduser().resolve()

    if not dataset_file.exists():
        raise FileNotFoundError(
            f"Dataset not found: {dataset_file}\n"
            "Place the CSV in data/raw/ or provide its path using --input."
        )

    print("Loading dataset...")
    df = pd.read_csv(dataset_file)

    required_columns = ["timestamp", *BUILDING_COLUMNS]
    missing_columns = [
        column for column in required_columns
        if column not in df.columns
    ]

    if missing_columns:
        raise ValueError(
            f"Missing required dataset columns: {missing_columns}"
        )

    print("\n===== DATASET INFO =====")
    print("Rows:", len(df))
    print("Columns:", list(df.columns))

    print("\n===== MISSING VALUES =====")
    print(df.isna().sum())

    # Convert Unix timestamps to Indian Standard Time
    df["timestamp"] = pd.to_datetime(
        df["timestamp"],
        unit="s",
        utc=True
    ).dt.tz_convert("Asia/Kolkata")

    print("\n===== DATE RANGE =====")
    print("Start Date:", df["timestamp"].min())
    print("End Date:", df["timestamp"].max())

    print("\n===== AVERAGE POWER =====")
    for col in BUILDING_COLUMNS:
        print(f"{col}: {df[col].mean():.2f}")

    print("\n===== MAXIMUM POWER =====")
    for col in BUILDING_COLUMNS:
        print(f"{col}: {df[col].max():.2f}")

    print("\n===== MINIMUM POWER =====")
    for col in BUILDING_COLUMNS:
        print(f"{col}: {df[col].min():.2f}")

    print("\n===== TOTAL ENERGY BY BUILDING =====")
    for col in BUILDING_COLUMNS:
        print(f"{col}: {df[col].sum():.2f}")

    # Monthly average Academic power
    df["month"] = df["timestamp"].dt.month

    print("\n===== MONTHLY AVERAGE POWER =====")
    monthly_avg = df.groupby("month")["Academic"].mean()
    print(monthly_avg)

    monthly_avg.plot(kind="line", marker="o")
    plt.title("Academic Building Monthly Average Power")
    plt.xlabel("Month")
    plt.ylabel("Average Power (Watts)")
    plt.grid(True)
    plt.tight_layout()
    plt.show()
    plt.close()

    # Total building consumption
    total_energy = df[BUILDING_COLUMNS].sum()

    plt.figure(figsize=(10, 5))
    total_energy.sort_values(ascending=False).plot(kind="bar")
    plt.title("Total Energy Consumption by Building")
    plt.ylabel("Total Energy")
    plt.xticks(rotation=45)
    plt.tight_layout()
    plt.show()
    plt.close()

    # Hourly average Academic power
    df["hour"] = df["timestamp"].dt.hour
    hourly_avg = df.groupby("hour")["Academic"].mean()

    print("\n===== HOURLY AVERAGE POWER =====")
    print(hourly_avg)

    plt.figure(figsize=(10, 5))
    hourly_avg.plot(kind="line", marker="o")
    plt.title("Academic Building Hourly Average Power")
    plt.xlabel("Hour")
    plt.ylabel("Average Power (Watts)")
    plt.grid(True)
    plt.tight_layout()
    plt.show()
    plt.close()

    # Time-based features
    df["year"] = df["timestamp"].dt.year
    df["month"] = df["timestamp"].dt.month
    df["day"] = df["timestamp"].dt.day
    df["hour"] = df["timestamp"].dt.hour
    df["weekday"] = df["timestamp"].dt.dayofweek

    print("\n===== TIMESTAMP FEATURES =====")
    print(
        df[["timestamp", "year", "month", "day", "hour", "weekday"]].head()
    )

    # Weekday vs weekend comparison
    weekday_avg = df.loc[df["weekday"] < 5, "Academic"].mean()
    weekend_avg = df.loc[df["weekday"] >= 5, "Academic"].mean()

    print("\n===== WEEKDAY VS WEEKEND =====")
    print("Weekday Average:", weekday_avg)
    print("Weekend Average:", weekend_avg)

    print("\nEDA completed successfully!")


if __name__ == "__main__":
    main()
