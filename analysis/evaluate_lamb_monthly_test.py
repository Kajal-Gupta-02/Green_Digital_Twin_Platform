import pandas as pd
import numpy as np
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

p = "data/processed/bdg2/model_results/Lamb_industrial_Carla_predictions.csv"
df = pd.read_csv(p)
df["month"] = pd.to_datetime(df["target_timestamp"]).dt.to_period("M")

models = ["Energy_Only", "Energy_Temperature", "Energy_Full_Weather"]

for month, group in df.groupby("month"):
    print(f"\nMONTH: {month} | Observations: {len(group)}")
    y = group["actual_electricity"]

    for model in models:
        pred = group[f"{model}_prediction"]
        mae = mean_absolute_error(y, pred)
        rmse = np.sqrt(mean_squared_error(y, pred))
        r2 = r2_score(y, pred)
        print(f"{model}: MAE={mae:.3f}, RMSE={rmse:.3f}, R2={r2:.4f}")
