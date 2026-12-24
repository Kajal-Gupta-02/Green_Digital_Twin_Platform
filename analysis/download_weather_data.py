
import json
import urllib.parse
import urllib.request
from pathlib import Path

import pandas as pd


# Project paths
PROJECT_DIR = Path(__file__).resolve().parents[1]
OUTPUT_DIR = PROJECT_DIR / "data" / "raw"
OUTPUT_FILE = OUTPUT_DIR / "iiit_delhi_weather_hourly.csv"

# IIIT Delhi coordinates
LATITUDE = 28.5458
LONGITUDE = 77.2732

# Match the I-BLEND dataset period
START_DATE = "2013-08-10"
END_DATE = "2017-12-31"

# Open-Meteo Historical Weather API
API_URL = "https://archive-api.open-meteo.com/v1/archive"

PARAMETERS = {
    "latitude": LATITUDE,
    "longitude": LONGITUDE,
    "start_date": START_DATE,
    "end_date": END_DATE,
    "hourly": ",".join([
        "temperature_2m",
        "relative_humidity_2m",
        "precipitation",
        "shortwave_radiation",
        "wind_speed_10m",
    ]),
    "timezone": "Asia/Kolkata",
    "temperature_unit": "celsius",
    "wind_speed_unit": "kmh",
    "precipitation_unit": "mm",
    "models": "era5",
}


def download_weather_data():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    query_string = urllib.parse.urlencode(PARAMETERS)
    request_url = f"{API_URL}?{query_string}"

    print("Connecting to Open-Meteo...")
    print("Downloading historical weather data...")

    request = urllib.request.Request(
        request_url,
        headers={"User-Agent": "GreenDigitalTwin-Research/1.0"}
    )

    try:
        with urllib.request.urlopen(request, timeout=180) as response:
            data = json.loads(response.read().decode("utf-8"))

    except Exception as error:
        raise RuntimeError(
            f"Weather data download failed: {error}"
        ) from error

    if data.get("error"):
        raise RuntimeError(data.get("reason", "API returned an error"))

    hourly_data = data.get("hourly", {})

    if not hourly_data or "time" not in hourly_data:
        raise ValueError("API response does not contain hourly data.")

    df = pd.DataFrame(hourly_data)

    # Convert timestamps into timezone-aware datetime values
    df["time"] = pd.to_datetime(
        df["time"]
    ).dt.tz_localize("Asia/Kolkata")

    df = df.sort_values("time").reset_index(drop=True)

    # Validate the downloaded data
    if df.empty:
        raise ValueError("Downloaded weather dataset is empty.")

    if df["time"].duplicated().any():
        raise ValueError("Duplicate timestamps found.")

    if df.isna().all(axis=1).any():
        print("Warning: Some rows contain entirely missing values.")

    # Save CSV
    df.to_csv(OUTPUT_FILE, index=False)

    print("\nWEATHER DATA DOWNLOAD SUCCESSFUL")
    print("--------------------------------")
    print(f"Rows: {len(df):,}")
    print(f"Columns: {list(df.columns)}")
    print(f"Start: {df['time'].min()}")
    print(f"End: {df['time'].max()}")
    print(f"Timezone: {data.get('timezone')}")
    print(f"Requested model: ERA5")
    print(
        f"Returned grid coordinates: "
        f"{data.get('latitude')}, {data.get('longitude')}"
    )
    print(f"Output file: {OUTPUT_FILE}")

    print("\nMissing values:")
    print(df.isnull().sum())

    print("\nFirst five records:")
    print(df.head())


if __name__ == "__main__":
    download_weather_data()
