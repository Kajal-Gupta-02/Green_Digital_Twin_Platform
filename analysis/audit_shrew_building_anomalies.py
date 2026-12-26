import pandas as pd

metadata = pd.read_csv("data/raw/bdg2/metadata.csv")
raw_path = "data/raw/bdg2/electricity_cleaned.csv"

header = pd.read_csv(raw_path, nrows=0).columns

shrew = metadata[
    (metadata["site_id"] == "Shrew") &
    (metadata["electricity"].astype(str).str.lower() == "yes") &
    (metadata["building_id"].isin(header))
]

ids = shrew["building_id"].tolist()

df = pd.read_csv(raw_path, usecols=["timestamp"] + ids)
df["timestamp"] = pd.to_datetime(df["timestamp"])

for month in [6, 7]:
    data = df[
        (df["timestamp"].dt.year == 2017) &
        (df["timestamp"].dt.month == month)
    ]

    print(f"\n========== SHREW 2017-{month:02d} ==========")

    for building in ids:
        s = data[building].dropna()

        if len(s) == 0:
            continue

        print(
            building,
            "| count:", len(s),
            "| mean:", round(s.mean(), 4),
            "| min:", round(s.min(), 4),
            "| max:", round(s.max(), 4),
            "| unique:", s.nunique(),
            "| near-zero %:", round((s <= 1).mean() * 100, 1)
        )
