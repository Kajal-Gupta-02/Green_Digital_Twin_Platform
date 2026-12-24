
import { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  LineChart,
  Line,
  BarChart,
  Bar,
  Legend,
} from "recharts";
import {
  CloudSun,
  Thermometer,
  Droplets,
  Sun,
  Wind,
  Zap,
  Leaf,
  Building2,
  Database,
  CheckCircle2,
  Activity,
  Sparkles,
} from "lucide-react";
import "./WeatherAnalyticsPanel.css";

const DATA_URL = "/data/academic_energy_weather_hourly.csv";

const MODEL_RESULTS = [
  {
    name: "Energy only",
    mae: "2,091.08",
    rmse: "3,835.45",
    r2: "0.9336",
    note: "Best-performing model",
  },
  {
    name: "Energy + same-hour weather",
    mae: "2,139.86",
    rmse: "3,907.34",
    r2: "0.9311",
    note: "Weather measured at prediction hour",
  },
  {
    name: "Energy + lagged weather",
    mae: "2,144.81",
    rmse: "3,941.52",
    r2: "0.9299",
    note: "Previous-hour and previous-day weather",
  },
];

function parseCsvLine(line) {
  return line.split(",");
}

function formatNumber(value, digits = 1) {
  return Number(value).toLocaleString("en-IN", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  });
}

function monthLabel(month) {
  const [year, number] = month.split("-");
  return new Date(
    Number(year),
    Number(number) - 1,
    1
  ).toLocaleDateString("en-IN", {
    month: "short",
    year: "2-digit",
  });
}

function buildMonthlySummary(rows) {
  const groups = new Map();

  rows.forEach((row) => {
    const month = row.time.slice(0, 7);

    if (!groups.has(month)) {
      groups.set(month, {
        month,
        count: 0,
        energySum: 0,
        energyCount: 0,
        temperatureSum: 0,
        humiditySum: 0,
        precipitationSum: 0,
        radiationSum: 0,
        windSum: 0,
      });
    }

    const item = groups.get(month);
    item.count += 1;

    if (Number.isFinite(row.academic_power_w)) {
      item.energySum += row.academic_power_w;
      item.energyCount += 1;
    }

    item.temperatureSum += row.temperature_2m;
    item.humiditySum += row.relative_humidity_2m;
    item.precipitationSum += row.precipitation;
    item.radiationSum += row.shortwave_radiation;
    item.windSum += row.wind_speed_10m;
  });

  return [...groups.values()].map((item) => ({
    ...item,
    label: monthLabel(item.month),
    academicPower: item.energyCount
      ? item.energySum / item.energyCount
      : null,
    temperature: item.temperatureSum / item.count,
    humidity: item.humiditySum / item.count,
    precipitation: item.precipitationSum,
    radiation: item.radiationSum / item.count,
    wind: item.windSum / item.count,
  }));
}

const chartTooltipStyle = {
  backgroundColor: "#101f29",
  border: "1px solid rgba(143, 190, 168, .22)",
  borderRadius: "12px",
  color: "#edf8f1",
  boxShadow: "0 14px 35px rgba(0,0,0,.3)",
};

export default function WeatherAnalyticsPanel() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    fetch(DATA_URL)
      .then((response) => {
        if (!response.ok) {
          throw new Error(
            "Could not load the integrated energy-weather dataset."
          );
        }
        return response.text();
      })
      .then((csv) => {
        const lines = csv.trim().split(/\r?\n/);
        const headers = parseCsvLine(lines[0]);

        const index = Object.fromEntries(
          headers.map((name, i) => [name.trim(), i])
        );

        const required = [
          "time",
          "academic_power_w",
          "temperature_2m",
          "relative_humidity_2m",
          "precipitation",
          "shortwave_radiation",
          "wind_speed_10m",
        ];

        const missing = required.filter(
          (name) => index[name] === undefined
        );

        if (missing.length) {
          throw new Error(
            `Dataset is missing columns: ${missing.join(", ")}`
          );
        }

        const parsed = lines
          .slice(1)
          .filter(Boolean)
          .map((line) => {
            const values = parseCsvLine(line);

            const numeric = (column) => {
              const value = values[index[column]]?.trim() ?? "";
              return value === "" ? null : Number(value);
            };

            return {
              time: values[index.time]?.trim() ?? "",
              academic_power_w: numeric("academic_power_w"),
              temperature_2m: numeric("temperature_2m"),
              relative_humidity_2m: numeric("relative_humidity_2m"),
              precipitation: numeric("precipitation") ?? 0,
              shortwave_radiation: numeric("shortwave_radiation") ?? 0,
              wind_speed_10m: numeric("wind_speed_10m"),
            };
          })
          .filter(
            (row) =>
              row.time &&
              Number.isFinite(row.temperature_2m) &&
              Number.isFinite(row.relative_humidity_2m) &&
              Number.isFinite(row.precipitation) &&
              Number.isFinite(row.shortwave_radiation) &&
              Number.isFinite(row.wind_speed_10m)
          );

        if (!cancelled) {
          setRows(parsed);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err.message ||
              "An error occurred while loading weather data."
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const monthly = useMemo(
    () => buildMonthlySummary(rows),
    [rows]
  );

  // Dynamic environmental highlights calculated from monthly data.
  const environmentalInsights = useMemo(() => {
    if (!monthly.length) return null;

    const hottest = [...monthly].sort(
      (a, b) => b.temperature - a.temperature
    )[0];

    const coolest = [...monthly].sort(
      (a, b) => a.temperature - b.temperature
    )[0];

    const highestSolar = [...monthly].sort(
      (a, b) => b.radiation - a.radiation
    )[0];

    const highestRainfall = [...monthly].sort(
      (a, b) => b.precipitation - a.precipitation
    )[0];

    return {
      hottest,
      coolest,
      highestSolar,
      highestRainfall,
    };
  }, [monthly]);

  const averages = useMemo(() => {
    if (!rows.length) return null;

    const total = rows.reduce(
      (sum, row) => ({
        temperature: sum.temperature + row.temperature_2m,
        humidity: sum.humidity + row.relative_humidity_2m,
        radiation: sum.radiation + row.shortwave_radiation,
        wind: sum.wind + row.wind_speed_10m,
        energy:
          sum.energy +
          (Number.isFinite(row.academic_power_w)
            ? row.academic_power_w
            : 0),
        energyCount:
          sum.energyCount +
          (Number.isFinite(row.academic_power_w) ? 1 : 0),
      }),
      {
        temperature: 0,
        humidity: 0,
        radiation: 0,
        wind: 0,
        energy: 0,
        energyCount: 0,
      }
    );

    return {
      temperature: total.temperature / rows.length,
      humidity: total.humidity / rows.length,
      radiation: total.radiation / rows.length,
      wind: total.wind / rows.length,
      energy: total.energyCount
        ? total.energy / total.energyCount
        : 0,
    };
  }, [rows]);

  if (loading) {
    return (
      <section className="weather-page">
        <div className="weather-state">
          <span className="weather-spinner" />
          Loading historical energy and weather data...
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="weather-page">
        <div className="weather-state weather-error">
          <strong>Weather data could not be loaded.</strong>
          <p>{error}</p>
          <span>
            Check that the CSV exists at
            public/data/academic_energy_weather_hourly.csv.
          </span>
        </div>
      </section>
    );
  }

  return (
    <section className="weather-page">
      {/* HERO */}
      <header className="weather-hero">
        <div className="weather-hero-content">
          <div className="weather-hero-tag">
            <span className="weather-live-dot" />
            HISTORICAL ENVIRONMENTAL ANALYTICS
          </div>

          <h1>
            Weather <span>Analytics</span>
          </h1>

          <p>
            Understanding the relationship between atmospheric
            conditions and building energy demand.
          </p>

          <div className="weather-hero-meta">
            <span>
              <Building2 size={15} />
              IIIT Delhi · Academic Building
            </span>

            <span>
              <Database size={15} />
              {rows.length.toLocaleString("en-IN")} hourly records
            </span>
          </div>
        </div>

        <div className="weather-hero-art" aria-hidden="true">
          <div className="weather-orbit weather-orbit-one" />
          <div className="weather-orbit weather-orbit-two" />

          <div className="weather-sun">
            <Sun size={43} />
          </div>

          <div className="weather-cloud">
            <CloudSun size={68} />
          </div>

          <div className="weather-art-caption">
            WEATHER × ENERGY
          </div>
        </div>

        <div className="weather-source">
          <CloudSun size={17} />
          ERA5 · Open-Meteo
        </div>
      </header>

      {/* DATA NOTICE */}
      <div className="weather-notice">
        <span className="weather-notice-icon">
          <Activity size={17} />
        </span>

        <p>
          <strong>Dataset scope</strong>
          ERA5 historical reanalysis estimates for the IIIT Delhi
          area—not direct campus sensor readings. Coverage:
          <b> 10 Aug 2013 – 31 Dec 2017</b>.
        </p>
      </div>

      {/* KPI HEADING */}
      <div className="weather-section-title">
        <div>
          <span>AT A GLANCE</span>
          <h2>Environmental overview</h2>
        </div>

        <p>
          Historical averages across the complete weather record
        </p>
      </div>

      {/* KPI CARDS */}
      {averages && (
        <div className="weather-kpis">
          <article className="weather-kpi kpi-temperature">
            <div className="weather-kpi-top">
              <span className="weather-kpi-icon">
                <Thermometer size={21} />
              </span>
              <span className="weather-kpi-unit">°C</span>
            </div>
            <span className="weather-kpi-label">
              Average temperature
            </span>
            <strong>{formatNumber(averages.temperature)}</strong>
            <span className="weather-kpi-foot">
              Air temperature · 2 m
            </span>
            <div className="weather-kpi-glow" />
          </article>

          <article className="weather-kpi kpi-humidity">
            <div className="weather-kpi-top">
              <span className="weather-kpi-icon">
                <Droplets size={21} />
              </span>
              <span className="weather-kpi-unit">%</span>
            </div>
            <span className="weather-kpi-label">
              Relative humidity
            </span>
            <strong>{formatNumber(averages.humidity)}</strong>
            <span className="weather-kpi-foot">
              Moisture in the air
            </span>
            <div className="weather-kpi-glow" />
          </article>

          <article className="weather-kpi kpi-solar">
            <div className="weather-kpi-top">
              <span className="weather-kpi-icon">
                <Sun size={21} />
              </span>
              <span className="weather-kpi-unit">W/m²</span>
            </div>
            <span className="weather-kpi-label">
              Solar radiation
            </span>
            <strong>{formatNumber(averages.radiation)}</strong>
            <span className="weather-kpi-foot">
              Shortwave radiation
            </span>
            <div className="weather-kpi-glow" />
          </article>

          <article className="weather-kpi kpi-wind">
            <div className="weather-kpi-top">
              <span className="weather-kpi-icon">
                <Wind size={21} />
              </span>
              <span className="weather-kpi-unit">km/h</span>
            </div>
            <span className="weather-kpi-label">
              Average wind speed
            </span>
            <strong>{formatNumber(averages.wind)}</strong>
            <span className="weather-kpi-foot">
              Wind at 10 m
            </span>
            <div className="weather-kpi-glow" />
          </article>

          <article className="weather-kpi kpi-energy">
            <div className="weather-kpi-top">
              <span className="weather-kpi-icon">
                <Zap size={21} />
              </span>
              <span className="weather-kpi-unit">W</span>
            </div>
            <span className="weather-kpi-label">
              Academic power
            </span>
            <strong>{formatNumber(averages.energy, 0)}</strong>
            <span className="weather-kpi-foot">
              Average observed power
            </span>
            <div className="weather-kpi-glow" />
          </article>
        </div>
      )}

      {/* CHARTS */}
      <div className="weather-section-title weather-chart-title">
        <div>
          <span>CLIMATE PATTERNS</span>
          <h2>Weather & energy trends</h2>
        </div>
        <p>
          Monthly aggregation · August 2013 to December 2017
        </p>
      </div>

      <div className="weather-chart-grid">
        {/* ENERGY + TEMPERATURE */}
        <article className="weather-panel weather-panel-wide">
          <div className="weather-panel-heading">
            <div>
              <span className="panel-index">
                01 / ENERGY & TEMPERATURE
              </span>
              <h2>Monthly temperature and Academic power</h2>
              <p>
                Monthly averages; power values exclude missing
                energy readings.
              </p>
            </div>
            <span className="panel-icon">
              <Activity size={19} />
            </span>
          </div>

          <div className="weather-chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={monthly}
                margin={{
                  top: 10,
                  right: 18,
                  left: 0,
                  bottom: 4,
                }}
              >
                <CartesianGrid
                  stroke="#29404a"
                  strokeDasharray="3 5"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  minTickGap={24}
                  tick={{ fontSize: 11, fill: "#91a7aa" }}
                  axisLine={{ stroke: "#38505a" }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="power"
                  tick={{ fontSize: 11, fill: "#91a7aa" }}
                  tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="temp"
                  orientation="right"
                  tick={{ fontSize: 11, fill: "#91a7aa" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={chartTooltipStyle}
                  formatter={(value, name) => [
                    `${formatNumber(value, 1)} ${
                      name === "Temperature" ? "°C" : "W"
                    }`,
                    name,
                  ]}
                />
                <Legend
                  wrapperStyle={{
                    color: "#b8c9c5",
                    fontSize: 11,
                    paddingTop: 10,
                  }}
                />
                <Line
                  yAxisId="power"
                  type="monotone"
                  dataKey="academicPower"
                  name="Academic power"
                  stroke="#70e0a2"
                  strokeWidth={2.8}
                  dot={false}
                  connectNulls
                  activeDot={{
                    r: 5,
                    fill: "#70e0a2",
                    stroke: "#10242a",
                    strokeWidth: 2,
                  }}
                />
                <Line
                  yAxisId="temp"
                  type="monotone"
                  dataKey="temperature"
                  name="Temperature"
                  stroke="#ffbd70"
                  strokeWidth={2.6}
                  dot={false}
                  activeDot={{
                    r: 5,
                    fill: "#ffbd70",
                    stroke: "#10242a",
                    strokeWidth: 2,
                  }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* HUMIDITY */}
        <article className="weather-panel">
          <div className="weather-panel-heading">
            <div>
              <span className="panel-index">02 / MOISTURE</span>
              <h2>Relative humidity</h2>
              <p>Monthly average humidity levels (%).</p>
            </div>
            <span className="panel-icon panel-icon-blue">
              <Droplets size={19} />
            </span>
          </div>

          <div className="weather-chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={monthly}
                margin={{
                  top: 10,
                  right: 12,
                  left: 0,
                  bottom: 4,
                }}
              >
                <CartesianGrid
                  stroke="#29404a"
                  strokeDasharray="3 5"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  minTickGap={24}
                  tick={{ fontSize: 10, fill: "#91a7aa" }}
                  axisLine={{ stroke: "#38505a" }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: "#91a7aa" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={chartTooltipStyle}
                  formatter={(value) => [
                    `${formatNumber(value)}%`,
                    "Humidity",
                  ]}
                />
                <Line
                  type="monotone"
                  dataKey="humidity"
                  name="Humidity"
                  stroke="#66c9ed"
                  strokeWidth={2.8}
                  dot={false}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* SOLAR + RAINFALL */}
        <article className="weather-panel">
          <div className="weather-panel-heading">
            <div>
              <span className="panel-index">
                03 / SUNLIGHT & RAIN
              </span>
              <h2>Environmental conditions</h2>
              <p>
                Average solar radiation and monthly rainfall total.
              </p>
            </div>
            <span className="panel-icon panel-icon-gold">
              <Sun size={19} />
            </span>
          </div>

          <div className="weather-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthly}
                margin={{
                  top: 10,
                  right: 12,
                  left: 0,
                  bottom: 4,
                }}
              >
                <CartesianGrid
                  stroke="#29404a"
                  strokeDasharray="3 5"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  minTickGap={24}
                  tick={{ fontSize: 10, fill: "#91a7aa" }}
                  axisLine={{ stroke: "#38505a" }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="rain"
                  tick={{ fontSize: 11, fill: "#91a7aa" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="solar"
                  orientation="right"
                  tick={{ fontSize: 11, fill: "#91a7aa" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={chartTooltipStyle} />
                <Legend
                  wrapperStyle={{
                    color: "#b8c9c5",
                    fontSize: 10,
                    paddingTop: 8,
                  }}
                />
                <Bar
                  yAxisId="solar"
                  dataKey="radiation"
                  name="Solar radiation (W/m²)"
                  fill="#f3b85e"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  yAxisId="rain"
                  dataKey="precipitation"
                  name="Precipitation (mm)"
                  fill="#5bbde1"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>
      </div>

      {/* MODEL COMPARISON */}
      <article className="weather-panel model-comparison">
        <div className="weather-panel-heading">
          <div>
            <span className="panel-index">
              04 / MODEL EXPERIMENT
            </span>
            <h2>
              Does adding weather improve energy prediction?
            </h2>
            <p>
              Same chronological test period and identical
              observations across all three models.
            </p>
          </div>
          <span className="panel-icon panel-icon-purple">
            <Sparkles size={19} />
          </span>
        </div>

        <div className="weather-table-wrap">
          <table className="weather-table">
            <thead>
              <tr>
                <th>Model</th>
                <th>MAE (W) ↓</th>
                <th>RMSE (W) ↓</th>
                <th>R² ↑</th>
                <th>Observation</th>
              </tr>
            </thead>
            <tbody>
              {MODEL_RESULTS.map((model) => (
                <tr
                  key={model.name}
                  className={
                    model.name === "Energy only"
                      ? "best-model"
                      : ""
                  }
                >
                  <td>
                    {model.name}
                    {model.name === "Energy only" && (
                      <span className="best-pill">BEST</span>
                    )}
                  </td>
                  <td>{model.mae}</td>
                  <td>{model.rmse}</td>
                  <td>{model.r2}</td>
                  <td>{model.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="weather-interpretation">
          <CheckCircle2 size={19} />
          <p>
            In this experiment, adding same-hour or lagged weather
            features did not improve the Random Forest model over
            the energy-only baseline. This does not mean weather
            has no relationship with energy use; it means these
            features did not improve this particular one-hour-ahead
            prediction setup.
          </p>
        </div>
      </article>

      {/* DYNAMIC HISTORICAL WEATHER HIGHLIGHTS */}
      {environmentalInsights && (
        <article className="weather-panel weather-highlights">
          <div className="weather-panel-heading">
            <div>
              <span className="panel-index">
                05 / ENVIRONMENTAL OBSERVATIONS
              </span>
              <h2>Historical Weather Highlights</h2>
              <p>
                Automatically identified from monthly historical
                weather observations.
              </p>
            </div>
            <span className="panel-icon panel-icon-green">
              <Leaf size={19} />
            </span>
          </div>

          <div className="weather-insight-grid">
            <div className="weather-insight-card highlight-temperature">
              <Thermometer />
              <span>Hottest month</span>
              <strong>{environmentalInsights.hottest.label}</strong>
              <small>
                {formatNumber(
                  environmentalInsights.hottest.temperature
                )}{" "}
                °C monthly average
              </small>
            </div>

            <div className="weather-insight-card highlight-coolest">
              <CloudSun />
              <span>Coolest month</span>
              <strong>{environmentalInsights.coolest.label}</strong>
              <small>
                {formatNumber(
                  environmentalInsights.coolest.temperature
                )}{" "}
                °C monthly average
              </small>
            </div>

            <div className="weather-insight-card highlight-solar">
              <Sun />
              <span>Highest solar radiation</span>
              <strong>{environmentalInsights.highestSolar.label}</strong>
              <small>
                {formatNumber(
                  environmentalInsights.highestSolar.radiation
                )}{" "}
                W/m² monthly average
              </small>
            </div>

            <div className="weather-insight-card highlight-rain">
              <Droplets />
              <span>Highest rainfall</span>
              <strong>{environmentalInsights.highestRainfall.label}</strong>
              <small>
                {formatNumber(
                  environmentalInsights.highestRainfall.precipitation
                )}{" "}
                mm monthly total
              </small>
            </div>
          </div>
        </article>
      )}

      {/* SUSTAINABILITY INSIGHTS */}
      <section className="weather-insights">
        <div className="weather-insight-visual">
          <div className="insight-globe">
            <Leaf size={48} />
          </div>

          <span className="insight-orbit insight-orbit-a" />
          <span className="insight-orbit insight-orbit-b" />

          <div className="insight-visual-caption">
            DATA-DRIVEN
            <br />
            SUSTAINABILITY
          </div>
        </div>

        <div className="weather-insight-copy">
          <span className="panel-index">
            WHY WEATHER ANALYTICS MATTERS
          </span>
          <h2>Context behind energy demand.</h2>
          <p>
            Weather variables add environmental context to
            historical building-energy analysis. They help explore
            seasonal patterns and support future research into
            weather-aware forecasting.
          </p>

          <div className="insight-points">
            <span>
              <CheckCircle2 size={16} />
              Explore seasonal climate patterns
            </span>
            <span>
              <CheckCircle2 size={16} />
              Compare weather with building demand
            </span>
            <span>
              <CheckCircle2 size={16} />
              Support evidence-based energy decisions
            </span>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="weather-footnote">
        <span>
          <Database size={13} />
          {rows.length.toLocaleString("en-IN")} hourly weather
          records loaded
        </span>
        <span>
          Wind: km/h · Precipitation: mm · Radiation: W/m² ·
          Time zone: Asia/Kolkata
        </span>
      </footer>
    </section>
  );
}
