import pandas as pd

path = "data/processed/bdg2/model_ready/Lamb_industrial_Carla_model_ready.csv"

df = pd.read_csv(path)
df["target_timestamp"] = pd.to_datetime(df["target_timestamp"])

# Only original validation-period rows
validation = df[
    (df["target_timestamp"] >= "2017-02-16 18:00:00") &
    (df["target_timestamp"] <= "2017-08-09 08:00:00")
].copy()

daily = validation.groupby(
    validation["target_timestamp"].dt.date
)["target_electricity"].agg(
    readings="count",
    mean="mean",
    median="median",
    near_zero_pct=lambda x: (x <= 1).mean() * 100,
    normal_pct=lambda x: (x > 10).mean() * 100
).reset_index()

def classify(row):
    if row["near_zero_pct"] > 50:
        return "Near-zero"
    elif row["normal_pct"] > 80:
        return "Normal"
    return "Mixed"

daily["category"] = daily.apply(classify, axis=1)

print("\n========== LAMB VALIDATION DAILY CLASSIFICATION ==========")
print(daily["category"].value_counts().to_string())

print("\n========== CATEGORY SUMMARY ==========")
print(
    daily.groupby("category").agg(
        days=("readings", "count"),
        avg_daily_energy=("mean", "mean"),
        avg_near_zero_pct=("near_zero_pct", "mean")
    ).round(2).to_string()
)

print("\n========== FIRST 15 DAYS ==========")
print(daily.head(15).round(2).to_string(index=False))

print("\n========== LAST 15 DAYS ==========")
print(daily.tail(15).round(2).to_string(index=False))

daily.to_csv(
    "data/processed/bdg2/model_results/lamb_validation_daily_classification.csv",
    index=False
)

print("\nSaved daily classification CSV.")
