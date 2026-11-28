import { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend
} from "recharts";
import "./ForecastPanel.css";

const DATA = "/data/";

function parseCSV(text) {
  const [headerLine, ...lines] = text.trim().split(/\r?\n/);
  const headers = headerLine.split(",").map((x) => x.trim());
  return lines.filter(Boolean).map((line) => {
    const values = line.split(",");
    return Object.fromEntries(headers.map((h, i) => [h, values[i]?.trim() ?? ""]));
  });
}

function dateLabel(value) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString("en-IN", {
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: true
  });
}

const kw = (watts) => `${(Number(watts) / 1000).toFixed(1)} kW`;

export default function ForecastPanel() {
  const [forecast, setForecast] = useState([]);
  const [test, setTest] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const urls = [
          `${DATA}academic_forecast.csv`,
          `${DATA}academic_forecast_test.csv`,
          `${DATA}forecast_model_metrics.csv`
        ];
        const responses = await Promise.all(urls.map((url) => fetch(url)));
        if (responses.some((r) => !r.ok)) {
          throw new Error("One or more forecast CSV files were not found in public/data.");
        }
        const texts = await Promise.all(responses.map((r) => r.text()));
        const f = parseCSV(texts[0]).map((r) => ({
          ...r, predicted_power_w: Number(r.predicted_power_w),
          timeLabel: dateLabel(r.timestamp)
        }));
        const t = parseCSV(texts[1]).map((r) => ({
          ...r, actual_power_w: Number(r.actual_power_w),
          predicted_power_w: Number(r.predicted_power_w),
          timeLabel: dateLabel(r.timestamp)
        }));
        const m = parseCSV(texts[2])[0];
        if (active) {
          setForecast(f);
          setTest(t);
          setMetrics(m ? { ...m, mae_w: Number(m.mae_w), r2: Number(m.r2) } : null);
        }
      } catch (e) {
        if (active) setError(e.message || "Could not load forecast data.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, []);

  const summary = useMemo(() => {
    if (!forecast.length) return null;
    const vals = forecast.map((r) => r.predicted_power_w);
    const peak = Math.max(...vals);
    return {
      average: vals.reduce((a, b) => a + b, 0) / vals.length,
      peak,
      peakTime: forecast[vals.indexOf(peak)]?.timestamp
    };
  }, [forecast]);

  const testChart = useMemo(() => {
    if (test.length <= 240) return test;
    const step = Math.ceil(test.length / 240);
    return test.filter((_, i) => i % step === 0);
  }, [test]);

  if (loading) return <section className="forecast-panel"><div className="forecast-state">Loading forecasting results...</div></section>;
  if (error) return (
    <section className="forecast-panel">
      <div className="forecast-error">
        <strong>Forecast data unavailable</strong>
        <p>{error}</p>
        <p>Expected: academic_forecast.csv, academic_forecast_test.csv and forecast_model_metrics.csv.</p>
      </div>
    </section>
  );

  return (
    <section className="forecast-panel">
      <div className="forecast-heading">
        <div>
          <p className="forecast-eyebrow">AI-BASED ENERGY PREDICTION</p>
          <h2>Academic Building Forecast</h2>
          <p className="forecast-description">
            Hourly average power prediction using a Random Forest model with historical lag features.
          </p>
        </div>
        <span className="forecast-status">Historical-data model</span>
      </div>

      <div className="forecast-metric-grid">
        <article className="forecast-metric-card">
          <span>Mean Absolute Error</span>
          <strong>{metrics ? `${metrics.mae_w.toLocaleString("en-IN")} W` : "—"}</strong>
          <small>Lower values indicate smaller average errors</small>
        </article>
        <article className="forecast-metric-card">
          <span>R² Score</span>
          <strong>{metrics ? metrics.r2.toFixed(4) : "—"}</strong>
          <small>Chronological held-out test data</small>
        </article>
        <article className="forecast-metric-card">
          <span>Forecast Horizon</span>
          <strong>7 days</strong>
          <small>{forecast.length} hourly predictions</small>
        </article>
        <article className="forecast-metric-card">
          <span>Average Forecast</span>
          <strong>{summary ? kw(summary.average) : "—"}</strong>
          <small>Across the forecast period</small>
        </article>
      </div>

      <article className="forecast-chart-card">
        <div className="forecast-chart-heading">
          <div>
            <h3>Next 7 Days — Predicted Power</h3>
            <p>Hourly average power in kilowatts (kW)</p>
          </div>
          {summary && <div className="forecast-peak">
            <span>Highest predicted hour</span>
            <strong>{kw(summary.peak)}</strong>
            <small>{dateLabel(summary.peakTime)}</small>
          </div>}
        </div>
        <div className="forecast-chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={forecast} margin={{ top: 12, right: 18, left: 4, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="timeLabel" minTickGap={35} tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => (v / 1000).toFixed(0)} />
              <Tooltip labelFormatter={(v) => `Time: ${v}`} formatter={(v) => [kw(v), "Predicted power"]} />
              <Line type="monotone" dataKey="predicted_power_w" name="Predicted power"
                stroke="#4d8b70" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </article>

      <article className="forecast-chart-card">
        <div className="forecast-chart-heading">
          <div>
            <h3>Model Validation — Actual vs Predicted</h3>
            <p>Chronological test period; downsampled for chart readability</p>
          </div>
        </div>
        <div className="forecast-chart forecast-validation-chart">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={testChart} margin={{ top: 12, right: 18, left: 4, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="timeLabel" minTickGap={35} tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => (v / 1000).toFixed(0)} />
              <Tooltip labelFormatter={(v) => `Time: ${v}`} formatter={(v, name) => [kw(v), name]} />
              <Legend />
              <Line type="monotone" dataKey="actual_power_w" name="Actual power"
                stroke="#5479a8" strokeWidth={1.7} dot={false} />
              <Line type="monotone" dataKey="predicted_power_w" name="Predicted power"
                stroke="#d58b52" strokeWidth={1.7} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </article>

      <div className="forecast-note">
        <strong>How to interpret this forecast</strong>
        <p>
          MAE and R² describe one-hour-ahead predictions on the chronological test set,
          where preceding observed hourly readings provide lag features. The seven-day
          output is recursive: each predicted hour is used to generate the next hour.
        </p>
        <p>
          Forecast dates are 1–7 January 2018, immediately after the I-BLEND dataset
          ends on 31 December 2017. These are historical-data demonstration forecasts,
          not live predictions for the current date.
        </p>
      </div>
    </section>
  );
}
