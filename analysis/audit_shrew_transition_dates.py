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

df = df[
    (df["timestamp"] >= "2017-01-01") &
    (df["timestamp"] < "2017-05-01")
].copy()

df["date"] = df["timestamp"].dt.date

print("\n========== SHREW DAILY TRANSITION AUDIT ==========")

for building in ids:
    daily = df.groupby("date")[building].agg(
        readings="count",
        nonzero=lambda x: (x != 0).sum()
    )

    active_days = daily[daily["nonzero"] > 0]
    zero_days = daily[daily["nonzero"] == 0]

    print(f"\n{building}")
    print("Last day with non-zero readings:",
          active_days.index.max() if len(active_days) else "None")
    print("First fully-zero day:",
          zero_days.index.min() if len(zero_days) else "None")
