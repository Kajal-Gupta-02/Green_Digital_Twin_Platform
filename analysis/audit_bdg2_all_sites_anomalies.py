import pandas as pd

metadata = pd.read_csv("data/raw/bdg2/metadata.csv")
raw_path = "data/raw/bdg2/electricity_cleaned.csv"

header = pd.read_csv(raw_path, nrows=0).columns

metadata = metadata[
    (metadata["electricity"].astype(str).str.lower() == "yes") &
    (metadata["building_id"].isin(header))
]

building_ids = metadata["building_id"].tolist()

df = pd.read_csv(raw_path, usecols=["timestamp"] + building_ids)
df["timestamp"] = pd.to_datetime(df["timestamp"])

for month in [6, 7]:
    month_data = df[
        (df["timestamp"].dt.year == 2017) &
        (df["timestamp"].dt.month == month)
    ]

    results = []

    for site, group in metadata.groupby("site_id"):
        ids = group["building_id"].tolist()
        near_zero_count = 0
        constant_count = 0
        valid_count = 0

        for building in ids:
            s = month_data[building].dropna()

            if len(s) == 0:
                continue

            valid_count += 1
            near_zero_count += int((s <= 1).mean() > 0.50)
            constant_count += int(s.nunique() == 1)

        results.append({
            "site": site,
            "buildings": valid_count,
            "near_zero_gt50": near_zero_count,
            "constant_buildings": constant_count,
            "near_zero_pct_buildings":
                round(near_zero_count / valid_count * 100, 1)
                if valid_count else 0
        })

    result = pd.DataFrame(results).sort_values(
        "near_zero_pct_buildings", ascending=False
    )

    print(f"\n========== 2017-{month:02d} ALL SITES ==========")
    print(result.to_string(index=False))
