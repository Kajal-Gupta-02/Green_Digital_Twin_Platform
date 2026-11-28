
from pathlib import Path
import argparse
import pandas as pd
import numpy as np

# Project paths
PROJECT_DIR = Path(__file__).resolve().parents[1]
DEFAULT_DATASET = PROJECT_DIR / "data" / "raw" / "all_buildings_power.csv"
OUTPUT_DIR = PROJECT_DIR / "public" / "data"

# CEA grid emission factors (kg CO2 per kWh)
CEA_FACTORS = {
    2013: 0.774,   # FY 2013-14
    2014: 0.779,   # FY 2014-15
    2015: 0.774,   # FY 2015-16
    2016: 0.770,   # FY 2016-17
    2017: 0.754    # FY 2017-18
}

BUILDINGS = [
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

CHUNK_SIZE = 200000


def main():
    parser = argparse.ArgumentParser(
        description="Calculate building-wise and monthly carbon emissions."
    )
    parser.add_argument(
        "--input",
        type=Path,
        default=DEFAULT_DATASET,
        help="Path to all_buildings_power.csv"
    )
    args = parser.parse_args()

    dataset_file = args.input.expanduser().resolve()

    print("======================================")
    print("   CARBON FOOTPRINT ANALYSIS")
    print("======================================")

    if not dataset_file.exists():
        raise FileNotFoundError(
            f"Dataset not found: {dataset_file}\n"
            "Place all_buildings_power.csv in data/raw/ or provide "
            "its location using --input."
        )

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    total_energy_kwh = {
        building: 0.0 for building in BUILDINGS
    }

    total_co2_kg = {
        building: 0.0 for building in BUILDINGS
    }

    monthly_results = []

    print("\nLoading dataset in chunks...")

    try:
        for chunk_number, chunk in enumerate(
            pd.read_csv(dataset_file, chunksize=CHUNK_SIZE),
            start=1
        ):
            print(f"Processing chunk {chunk_number}...")

            chunk["timestamp"] = pd.to_datetime(
                chunk["timestamp"],
                unit="s",
                utc=True
            ).dt.tz_convert("Asia/Kolkata")

            # Financial year starts in April.
            financial_year = np.where(
                chunk["timestamp"].dt.month >= 4,
                chunk["timestamp"].dt.year,
                chunk["timestamp"].dt.year - 1
            )

            factors = pd.Series(
                financial_year,
                index=chunk.index
            ).map(CEA_FACTORS)

            # Building-wise energy and carbon calculation
            for building in BUILDINGS:
                power = pd.to_numeric(
                    chunk[building],
                    errors="coerce"
                )

                # Each source row represents one minute.
                # Energy (kWh) = Power (W) / 60,000
                energy_kwh = power / 60000.0

                total_energy_kwh[building] += (
                    energy_kwh.sum(skipna=True)
                )

                co2_kg = energy_kwh * factors

                total_co2_kg[building] += (
                    co2_kg.sum(skipna=True)
                )

            # Monthly Academic building carbon results
            academic_power = pd.to_numeric(
                chunk["Academic"],
                errors="coerce"
            )

            academic_energy = academic_power / 60000.0
            academic_co2 = academic_energy * factors

            monthly_data = pd.DataFrame({
                "timestamp": chunk["timestamp"],
                "energy_kwh": academic_energy,
                "co2_kg": academic_co2
            })

            monthly_data["month"] = (
                monthly_data["timestamp"].dt.strftime("%Y-%m")
            )

            monthly_result = (
                monthly_data
                .groupby("month")[["energy_kwh", "co2_kg"]]
                .sum()
                .reset_index()
            )

            monthly_results.append(monthly_result)

        print("\nAll chunks processed successfully!")

    except Exception as error:
        print("\nERROR OCCURRED:")
        print(type(error).__name__)
        print(error)
        raise

    if not monthly_results:
        raise ValueError("No data was processed from the dataset.")

    # Building-wise results
    results = pd.DataFrame({
        "Building": BUILDINGS,
        "Energy_kWh": [
            total_energy_kwh[building]
            for building in BUILDINGS
        ],
        "CO2_kg": [
            total_co2_kg[building]
            for building in BUILDINGS
        ]
    })

    results["CO2_tonnes"] = results["CO2_kg"] / 1000

    results = results.sort_values(
        "Energy_kWh",
        ascending=False
    )

    print("\n======================================")
    print("   BUILDING-WISE CARBON RESULTS")
    print("======================================")

    for _, row in results.iterrows():
        print(
            f"{row['Building']:<15} "
            f"Energy: {row['Energy_kWh']:,.2f} kWh | "
            f"CO2: {row['CO2_tonnes']:,.2f} tonnes"
        )

    # Total campus results
    total_energy = results["Energy_kWh"].sum()
    campus_co2_kg = results["CO2_kg"].sum()
    total_co2_tonnes = campus_co2_kg / 1000

    print("\n======================================")
    print("        TOTAL CAMPUS")
    print("======================================")

    print(f"Total Energy Consumption : {total_energy:,.2f} kWh")
    print(f"Total CO2 Emission       : {total_co2_tonnes:,.2f} tonnes CO2")

    # Monthly Academic results
    monthly_final = (
        pd.concat(monthly_results, ignore_index=True)
        .groupby("month")[["energy_kwh", "co2_kg"]]
        .sum()
        .reset_index()
    )

    monthly_final["co2_tonnes"] = (
        monthly_final["co2_kg"] / 1000
    )

    # Save results inside dashboard/public/data
    building_output = OUTPUT_DIR / "building_carbon_results.csv"
    monthly_output = OUTPUT_DIR / "academic_monthly_carbon.csv"

    results.to_csv(building_output, index=False)
    monthly_final.to_csv(monthly_output, index=False)

    print("\n======================================")
    print("        FILES CREATED")
    print("======================================")

    print(building_output)
    print(monthly_output)
    print("\nCarbon analysis completed successfully!")


if __name__ == "__main__":
    main()
