
from pathlib import Path
import argparse
import pandas as pd
import matplotlib.pyplot as plt

PROJECT_DIR = Path(__file__).resolve().parents[1]
DEFAULT_INPUT_DIR = PROJECT_DIR / "public" / "data"
OUTPUT_DIR = PROJECT_DIR / "public" / "data"


def main():
    parser = argparse.ArgumentParser(
        description="Visualize building-wise and monthly carbon emissions."
    )
    parser.add_argument(
        "--input-dir",
        type=Path,
        default=DEFAULT_INPUT_DIR,
        help="Folder containing the carbon result CSV files."
    )
    args = parser.parse_args()

    input_dir = args.input_dir.expanduser().resolve()
    building_file = input_dir / "building_carbon_results.csv"
    monthly_file = input_dir / "academic_monthly_carbon.csv"

    for file_path in [building_file, monthly_file]:
        if not file_path.exists():
            raise FileNotFoundError(
                f"Required file not found: {file_path}\n"
                "Run carbon.py first to generate the input CSV files."
            )

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    print("======================================")
    print("   CARBON VISUALIZATION")
    print("======================================")

    # Load carbon results
    building_data = pd.read_csv(building_file)
    monthly_data = pd.read_csv(monthly_file)

    if building_data.empty or monthly_data.empty:
        raise ValueError("Carbon result files contain no data.")

    # Building-wise CO2 emissions
    plt.figure(figsize=(12, 6))

    plt.bar(
        building_data["Building"],
        building_data["CO2_tonnes"]
    )

    plt.title("Building-wise CO₂ Emissions")
    plt.xlabel("Building")
    plt.ylabel("CO₂ Emissions (Tonnes)")
    plt.xticks(rotation=45)
    plt.tight_layout()

    building_plot = OUTPUT_DIR / "building_co2_emissions.png"
    plt.savefig(building_plot, dpi=300)
    plt.show()
    plt.close()

    # Monthly Academic CO2 emissions
    plt.figure(figsize=(12, 6))

    plt.plot(
        monthly_data["month"],
        monthly_data["co2_tonnes"],
        marker="o"
    )

    plt.title("Monthly CO₂ Emissions - Academic Building")
    plt.xlabel("Month")
    plt.ylabel("CO₂ Emissions (Tonnes)")

    step = max(1, len(monthly_data) // 12)

    plt.xticks(
        range(0, len(monthly_data), step),
        monthly_data["month"].iloc[::step],
        rotation=45
    )

    plt.grid(True, alpha=0.3)
    plt.tight_layout()

    monthly_plot = OUTPUT_DIR / "academic_monthly_co2.png"
    plt.savefig(monthly_plot, dpi=300)
    plt.show()
    plt.close()

    # Summary
    highest_building = building_data.loc[
        building_data["CO2_tonnes"].idxmax()
    ]

    print("\n======================================")
    print("       CARBON SUMMARY")
    print("======================================")

    print(f"Highest CO₂ building: {highest_building['Building']}")
    print(f"CO₂ emission: {highest_building['CO2_tonnes']:,.2f} tonnes")

    print("\nFiles created:")
    print(building_plot)
    print(monthly_plot)

    print("\nVisualization completed successfully!")


if __name__ == "__main__":
    main()
