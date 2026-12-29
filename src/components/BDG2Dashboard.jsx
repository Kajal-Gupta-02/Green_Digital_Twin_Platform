
import { useEffect, useMemo, useState } from "react";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LineChart,
  Line,
} from "recharts";

import {
  Activity,
  Building2,
  CalendarDays,
  Target,
} from "lucide-react";

import "./BDG2Dashboard.css";

const BUILDINGS = {
  Robin_education_Zenia: {
    label: "Robin Education",
    type: "Education",
    site: "Robin",
  },
  Lamb_industrial_Carla: {
    label: "Lamb Industrial",
    type: "Industrial",
    site: "Lamb",
  },
  Hog_education_Donnie: {
    label: "Hog Education",
    type: "Education",
    site: "Hog",
  },
};

const MODEL_LABELS = {
  Energy_Only: "Energy Only",
  Energy_Temperature: "Energy + Temperature",
  Energy_Full_Weather: "Full Weather",
};

const MAX_CHART_POINTS = 600;

const number = (value, decimals = 2) =>
  Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
  });

async function loadCSV(path) {
  const response = await fetch(path);

  if (!response.ok) {
    throw new Error(`Unable to load ${path}`);
  }

  const csv = await response.text();
  const lines = csv.trim().split(/\r?\n/);

  if (lines.length < 2) {
    throw new Error(`No records found in ${path}`);
  }

  const headers = lines[0].split(",").map((value) => value.trim());

  return lines.slice(1)
    .filter((line) => line.trim())
    .map((line) => {
      const values = line.split(",");
      const row = {};

      headers.forEach((header, index) => {
        const value = values[index]?.trim();
        const numeric = Number(value);

        row[header] =
          value !== "" && Number.isFinite(numeric)
            ? numeric
            : value;
      });

      return row;
    });
}

function preparePredictions(rows) {
  return rows.map((row) => ({
    timestamp: row.target_timestamp,
    actual: Number(row.actual_electricity),
    energyOnly: Number(row.Energy_Only_prediction),
    temperature: Number(row.Energy_Temperature_prediction),
    fullWeather: Number(row.Energy_Full_Weather_prediction),
  }));
}

function downsampleData(data, maxPoints = MAX_CHART_POINTS) {
  if (data.length <= maxPoints) {
    return data;
  }

  const step = (data.length - 1) / (maxPoints - 1);
  const sampled = [];

  for (let i = 0; i < maxPoints; i++) {
    sampled.push(data[Math.round(i * step)]);
  }

  return sampled;
}

export default function BDG2Dashboard({
  selectedBuilding: externalSelectedBuilding,
  onBuildingChange,
}) {
  const [metrics, setMetrics] = useState([]);
  const [predictionsByBuilding, setPredictionsByBuilding] = useState({});

  const selectedBuilding =
    BUILDINGS[externalSelectedBuilding]
      ? externalSelectedBuilding
      : "Robin_education_Zenia";

  const setSelectedBuilding = (building) => {
    if (onBuildingChange) {
      onBuildingChange(building);
    }
  };

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function fetchDashboardData() {
      try {
        const [metricRows, robin, lamb, hog] = await Promise.all([
          loadCSV("/data/bdg2/bdg2_model_metrics.csv"),
          loadCSV("/data/bdg2/Robin_education_Zenia_predictions.csv"),
          loadCSV("/data/bdg2/Lamb_industrial_Carla_predictions.csv"),
          loadCSV("/data/bdg2/Hog_education_Donnie_predictions.csv"),
        ]);

        if (cancelled) return;

        const organizedPredictions = {
          Robin_education_Zenia: preparePredictions(robin),
          Lamb_industrial_Carla: preparePredictions(lamb),
          Hog_education_Donnie: preparePredictions(hog),
        };

        setMetrics(metricRows);
        setPredictionsByBuilding(organizedPredictions);
        setLoading(false);
      } catch (err) {
        if (cancelled) return;

        setError(err.message || "Unable to load BDG2 data.");
        setLoading(false);
      }
    }

    fetchDashboardData();

    return () => {
      cancelled = true;
    };
  }, []);

  const selectedPredictions =
    predictionsByBuilding[selectedBuilding] || [];

  const chartPredictions = useMemo(
    () => downsampleData(selectedPredictions),
    [selectedPredictions]
  );

  const buildingMetrics = useMemo(
    () =>
      metrics.filter((row) => row.building === selectedBuilding),
    [metrics, selectedBuilding]
  );

  const bestModel = useMemo(() => {
    if (!buildingMetrics.length) return null;

    return buildingMetrics.reduce((best, current) =>
      current.MAE_kWh < best.MAE_kWh ? current : best
    );
  }, [buildingMetrics]);

  const totalTestRows = useMemo(
    () =>
      metrics
        .filter((row) => row.model === "Energy_Only")
        .reduce(
          (sum, row) => sum + Number(row.test_rows),
          0
        ),
    [metrics]
  );

  if (loading) {
    return (
      <section className="bdg-page">
        <div className="bdg-state">
          Loading BDG2 building analytics...
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="bdg-page">
        <div className="bdg-error">
          <strong>BDG2 data could not be loaded</strong>
          <p>{error}</p>
          <p>
            Check that the CSV files are present inside
            <code> public/data/bdg2/</code>.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="bdg-page">

      {/* PAGE HERO */}

      <div className="bdg-heading">
        <div className="bdg-hero-content">
          <span className="bdg-eyebrow">
            BUILDING DATA GENOME PROJECT 2
          </span>

          <h1>BDG2 Analytics Explorer</h1>

          <p>
            Historical hourly electricity analysis and predictive
            model evaluation across three selected buildings.
          </p>
        </div>

        <div className="bdg-period-chip">
          <CalendarDays size={15} />
          <span>Jan 2016 – Dec 2017</span>
        </div>

        <div className="bdg-hero-decoration" aria-hidden="true">
          <div className="bdg-hero-orbit">
            <div className="bdg-orbit-dot" />
          </div>

          <div className="bdg-hero-bars">
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
      </div>

      {/* CONTEXT NOTE */}

      <div className="bdg-context-note">
        <strong>Separate experimental dataset</strong>
        <span>
          BDG2 results are analysed independently from I-BLEND.
          Values and units are dataset-specific.
        </span>
      </div>

      {/* KPI CARDS */}

      <div className="bdg-kpi-grid">
        <article className="bdg-kpi-card">
          <div className="bdg-kpi-icon green">
            <Building2 size={19} />
          </div>
          <span>Selected buildings</span>
          <strong>03</strong>
          <small>Education and industrial</small>
        </article>

        <article className="bdg-kpi-card">
          <div className="bdg-kpi-icon blue">
            <Activity size={19} />
          </div>
          <span>Selected building</span>
          <strong className="bdg-kpi-name">
            {BUILDINGS[selectedBuilding].label}
          </strong>
          <small>{BUILDINGS[selectedBuilding].type}</small>
        </article>

        <article className="bdg-kpi-card">
          <div className="bdg-kpi-icon peach">
            <CalendarDays size={19} />
          </div>
          <span>Test observations</span>
          <strong>
            {number(buildingMetrics[0]?.test_rows || 0, 0)}
          </strong>
          <small>Held-out hourly records</small>
        </article>

        <article className="bdg-kpi-card">
          <div className="bdg-kpi-icon purple">
            <Target size={19} />
          </div>
          <span>Best model by MAE</span>
          <strong className="bdg-kpi-name">
            {MODEL_LABELS[bestModel?.model] || "—"}
          </strong>
          <small>
            {bestModel
              ? `${number(bestModel.MAE_kWh, 2)} kWh MAE`
              : "Model evaluation"}
          </small>
        </article>
      </div>

      {/* BUILDING SELECTOR */}

      <div className="bdg-selector-panel">
        <div>
          <span className="bdg-panel-kicker">
            BUILDING EXPLORER
          </span>

          <h2>Select a building</h2>

          <p>
            Compare model performance and test predictions
            for an individual building.
          </p>
        </div>

        <div className="bdg-building-options">
          {Object.entries(BUILDINGS).map(([key, building]) => (
            <button
              key={key}
              type="button"
              className={
                selectedBuilding === key
                  ? "bdg-building-button active"
                  : "bdg-building-button"
              }
              onClick={() => setSelectedBuilding(key)}
            >
              <span>{building.label}</span>
              <small>{building.type}</small>
            </button>
          ))}
        </div>
      </div>

      {/* CHARTS AND TABLES */}

      <div className="bdg-chart-grid">

        {/* MODEL PERFORMANCE */}

        <article className="bdg-panel bdg-wide">
          <div className="bdg-panel-heading">
            <div>
              <span className="bdg-panel-kicker">
                MODEL EVALUATION
              </span>

              <h2>Model Performance Comparison</h2>

              <p>
                Lower MAE and RMSE indicate smaller prediction errors.
                Higher R² indicates stronger fit to observed values.
              </p>
            </div>
          </div>

          <div className="bdg-table-wrap">
            <table className="bdg-table">
              <thead>
                <tr>
                  <th>Model</th>
                  <th>MAE (kWh)</th>
                  <th>RMSE (kWh)</th>
                  <th>R²</th>
                </tr>
              </thead>

              <tbody>
                {buildingMetrics.map((row) => (
                  <tr
                    key={`${row.building}-${row.model}`}
                    className={
                      row.model === bestModel?.model
                        ? "bdg-best-row"
                        : ""
                    }
                  >
                    <td>
                      {MODEL_LABELS[row.model] || row.model}

                      {row.model === bestModel?.model && (
                        <span className="bdg-best-tag">
                          Best MAE
                        </span>
                      )}
                    </td>

                    <td>{number(row.MAE_kWh, 3)}</td>
                    <td>{number(row.RMSE_kWh, 3)}</td>
                    <td>{number(row.R2, 4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        {/* ACTUAL VS PREDICTED */}

        <article className="bdg-panel bdg-wide">
          <div className="bdg-panel-heading">
            <div>
              <span className="bdg-panel-kicker">
                HELD-OUT TEST DATA
              </span>

              <h2>Actual vs Predicted Electricity</h2>

              <p>
                Hourly observed electricity and model predictions
                for the selected building. This is test-period
                evaluation, not live forecasting.
              </p>
            </div>
          </div>

          <div className="bdg-chart">
            <ResponsiveContainer width="100%" height={340}>
              <LineChart
                data={chartPredictions}
                margin={{
                  top: 10,
                  right: 18,
                  left: 8,
                  bottom: 8,
                }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--bdg-chart-grid)"
                />

                <XAxis
                  dataKey="timestamp"
                  tick={{
                    fill: "var(--bdg-chart-axis)",
                    fontSize: 9,
                  }}
                  axisLine={{ stroke: "var(--bdg-chart-axis)" }}
                  tickLine={{ stroke: "var(--bdg-chart-axis)" }}
                  interval="preserveStartEnd"
                  tickFormatter={(value) =>
                    String(value).slice(5, 16)
                  }
                />

                <YAxis
                  tick={{
                    fill: "var(--bdg-chart-axis)",
                    fontSize: 10,
                  }}
                  axisLine={{ stroke: "var(--bdg-chart-axis)" }}
                  tickLine={{ stroke: "var(--bdg-chart-axis)" }}
                />

                <Tooltip
                  contentStyle={{
                    background: "var(--bdg-tooltip-bg)",
                    border: "1px solid var(--bdg-tooltip-border)",
                    borderRadius: "9px",
                    color: "var(--bdg-text)",
                    boxShadow: "var(--bdg-tooltip-shadow)",
                  }}
                  labelStyle={{ color: "var(--bdg-text)" }}
                  labelFormatter={(value) => value}
                  formatter={(value, name) => [
                    `${number(value, 2)} kWh`,
                    name,
                  ]}
                />

                <Legend
                  wrapperStyle={{
                    color: "var(--bdg-chart-legend)",
                    fontSize: "12px",
                  }}
                />

                <Line
                  type="monotone"
                  dataKey="actual"
                  name="Actual"
                  stroke="#263f32"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />

                <Line
                  type="monotone"
                  dataKey="energyOnly"
                  name="Energy Only"
                  stroke="#4f9275"
                  strokeWidth={1.7}
                  dot={false}
                  isAnimationActive={false}
                />

                <Line
                  type="monotone"
                  dataKey="temperature"
                  name="Energy + Temperature"
                  stroke="#d2a16f"
                  strokeWidth={1.7}
                  dot={false}
                  isAnimationActive={false}
                />

                <Line
                  type="monotone"
                  dataKey="fullWeather"
                  name="Full Weather"
                  stroke="#7d9bc4"
                  strokeWidth={1.7}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <p className="bdg-chart-footnote">
            Chart displays a representative sample of up to
            600 test observations for smoother rendering.
            Model evaluation metrics use the complete test dataset.
          </p>
        </article>

        {/* MAE CHART */}

        <article className="bdg-panel">
          <div className="bdg-panel-heading">
            <div>
              <span className="bdg-panel-kicker">
                MODEL ACCURACY
              </span>

              <h2>MAE by Model</h2>

              <p>
                Absolute error comparison for the selected building.
              </p>
            </div>
          </div>

          <div className="bdg-chart">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart
                data={buildingMetrics}
                margin={{
                  top: 10,
                  right: 12,
                  left: 0,
                  bottom: 8,
                }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--bdg-chart-grid)"
                />

                <XAxis
                  dataKey="model"
                  tick={{
                    fill: "var(--bdg-chart-axis)",
                    fontSize: 9,
                  }}
                  axisLine={{ stroke: "var(--bdg-chart-axis)" }}
                  tickLine={{ stroke: "var(--bdg-chart-axis)" }}
                  tickFormatter={(value) =>
                    value === "Energy_Only"
                      ? "Energy"
                      : value === "Energy_Temperature"
                      ? "Temp."
                      : "Full weather"
                  }
                />

                <YAxis
                  tick={{
                    fill: "var(--bdg-chart-axis)",
                    fontSize: 10,
                  }}
                  axisLine={{ stroke: "var(--bdg-chart-axis)" }}
                  tickLine={{ stroke: "var(--bdg-chart-axis)" }}
                />

                <Tooltip
                  contentStyle={{
                    background: "var(--bdg-tooltip-bg)",
                    border: "1px solid var(--bdg-tooltip-border)",
                    borderRadius: "9px",
                    color: "var(--bdg-text)",
                    boxShadow: "var(--bdg-tooltip-shadow)",
                  }}
                  labelStyle={{ color: "var(--bdg-text)" }}
                  formatter={(value) => [
                    `${number(value, 3)} kWh`,
                    "MAE",
                  ]}
                  labelFormatter={(value) =>
                    MODEL_LABELS[value] || value
                  }
                />

                <Bar
                  dataKey="MAE_kWh"
                  name="MAE"
                  fill="#5b9c80"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={48}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* DATASET SUMMARY */}

        <article className="bdg-panel">
          <div className="bdg-panel-heading">
            <div>
              <span className="bdg-panel-kicker">
                PREDICTION DATA
              </span>

              <h2>Test Dataset Summary</h2>

              <p>
                Evaluation coverage for the selected building
                and its three model variants.
              </p>
            </div>
          </div>

          <div className="bdg-summary-list">
            <div>
              <span>Building</span>
              <strong>{BUILDINGS[selectedBuilding].label}</strong>
            </div>

            <div>
              <span>Building category</span>
              <strong>{BUILDINGS[selectedBuilding].type}</strong>
            </div>

            <div>
              <span>Test observations</span>
              <strong>
                {number(buildingMetrics[0]?.test_rows || 0, 0)}
              </strong>
            </div>

            <div>
              <span>Training observations</span>
              <strong>
                {number(buildingMetrics[0]?.train_rows || 0, 0)}
              </strong>
            </div>

            <div>
              <span>Prediction records loaded</span>
              <strong>
                {number(selectedPredictions.length, 0)}
              </strong>
            </div>

            <div>
              <span>Overall BDG2 test records</span>
              <strong>{number(totalTestRows, 0)}</strong>
            </div>
          </div>
        </article>
      </div>

      {/* METHODOLOGY */}

      <div className="bdg-method-note">
        <strong>Methodology & interpretation</strong>

        <p>
          BDG2 buildings are evaluated independently using hourly
          historical electricity data from 2016–2017. The displayed
          actual-versus-predicted values come from held-out test
          observations. The chart uses representative sampled points
          for visualization, while model metrics are calculated using
          the complete test observations. Weather features are compared
          experimentally; their contribution varies by building.
          These results do not represent live IoT monitoring,
          automated control, or guaranteed energy savings.
        </p>
      </div>
    </section>
  );
}
