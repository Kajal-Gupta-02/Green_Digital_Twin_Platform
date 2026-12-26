import pandas as pd

metadata_path = "data/raw/bdg2/metadata.csv"
raw_path = "data/raw/bdg2/electricity_cleaned.csv"

metadata = pd.read_csv(metadata_path)

lamb = metadata[
    (metadata["site_id"] == "Lamb") &
    (metadata["electricity"].astype(str).str.lower() == "yes")
]

building_ids = lamb["building_id"].tolist()

header = pd.read_csv(raw_path, nrows=0).columns
building_ids = [b for b in building_ids if b in header]

print("Lamb-site buildings with electricity data:", len(building_ids))

df = pd.read_csv(raw_path, usecols=["timestamp"] + building_ids)
df["timestamp"] = pd.to_datetime(df["timestamp"])

df = df[
    (df["timestamp"].dt.year == 2017) &
    (df["timestamp"].dt.month.isin([6, 7]))
].copy()

for month in [6, 7]:
    month_data = df[df["timestamp"].dt.month == month]
    rows = []

    for building in building_ids:
        s = month_data[building].dropna()

        if len(s) == 0:
            continue

        rows.append({
            "building": building,
            "count": len(s),
            "mean": s.mean(),
            "median": s.median(),
            "nunique": s.nunique(),
            "near_zero_pct": (s <= 1).mean() * 100
        })

    result = pd.DataFrame(rows).sort_values(
        ["near_zero_pct", "nunique"],
        ascending=[False, True]
    )

    print(f"\n========== 2017-{month:02d} ==========")
    print("Buildings with >50% near-zero readings:",
          (result["near_zero_pct"] > 50).sum())
    print("Buildings with one unique reading:",
          (result["nunique"] == 1).sum())

    print("\nMost suspicious buildings:")
    print(result.head(20).round(3).to_string(index=False))

    print("\nIndustrial buildings:")
    industrial = result[
        result["building"].str.contains("_industrial_", case=False)
    ]
    print(industrial.round(3).to_string(index=False))
