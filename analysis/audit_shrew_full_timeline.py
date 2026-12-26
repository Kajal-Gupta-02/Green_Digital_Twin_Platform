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
df["month"] = df["timestamp"].dt.to_period("M")

results = []

for month, group in df.groupby("month"):
    for building in ids:
        s = group[building].dropna()

        if len(s) == 0:
            continue

        results.append({
            "month": str(month),
            "building": building,
            "readings": len(s),
            "zero_pct": round((s == 0).mean() * 100, 1),
            "nonzero_count": int((s != 0).sum()),
            "unique": s.nunique(),
            "mean": round(s.mean(), 4)
        })

result = pd.DataFrame(results)

print("\n========== SHREW MONTHLY SUMMARY ==========")

summary = result.groupby("month").agg(
    buildings=("building", "nunique"),
    avg_zero_pct=("zero_pct", "mean"),
    fully_zero_buildings=("zero_pct", lambda x: (x == 100).sum()),
    buildings_with_nonzero=("nonzero_count", lambda x: (x > 0).sum())
).round(1)

print(summary.to_string())
