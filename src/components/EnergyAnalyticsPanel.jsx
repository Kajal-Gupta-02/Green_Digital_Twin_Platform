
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
  PieChart,
  Pie,
  Cell,
} from "recharts";

import {
  Activity,
  Building2,
  CalendarDays,
  Zap,
} from "lucide-react";

import "./EnergyAnalyticsPanel.css";

const COLORS = [
  "#4f9275",
  "#e59a83",
  "#7d9bc4",
  "#b49acb",
  "#d2ad62",
  "#65aaa8",
  "#9aab79",
  "#d18caa",
  "#8b929c",
];

const LABELS = {
  Academic: "Academic",
  Boys_main: "Boys Main",
  Boys_backup: "Boys Backup",
  Facilities: "Facilities",
  Girls_main: "Girls Main",
  Girls_backup: "Girls Backup",
  Lecture: "Lecture",
  Library: "Library",
  Mess: "Mess",
};

const number = (value, decimals = 0) =>
  Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
  });

function monthLabel(month) {
  const [year, monthNumber] = month.split("-");

  const date = new Date(
    Number(year),
    Number(monthNumber) - 1,
    1
  );

  return date.toLocaleDateString("en-IN", {
    month: "short",
    year: "2-digit",
  });
}

export default function EnergyAnalyticsPanel() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    fetch("/data/monthly_building_energy.csv")
      .then((response) => {
        if (!response.ok) {
          throw new Error(
            "CSV not found. Check public/data/monthly_building_energy.csv."
          );
        }

        return response.text();
      })
      .then((csv) => {
        const lines = csv.trim().split(/\r?\n/);

        if (lines.length < 2) {
          throw new Error("The monthly energy CSV is empty.");
        }

        const headers = lines[0]
          .split(",")
          .map((value) => value.trim());

        const monthIndex = headers.indexOf("month");
        const buildingIndex = headers.indexOf("building");
        const energyIndex = headers.indexOf("energy_kwh");

        if (
          monthIndex === -1 ||
          buildingIndex === -1 ||
          energyIndex === -1
        ) {
          throw new Error(
            "CSV must contain month, building and energy_kwh columns."
          );
        }

        const parsed = lines
          .slice(1)
          .filter((line) => line.trim() !== "")
          .map((line) => {
            const values = line.split(",");

            return {
              month: values[monthIndex]?.trim(),
              building: values[buildingIndex]?.trim(),
              energy: Number(values[energyIndex]),
            };
          })
          .filter((item) => {
            const validMonth =
              /^\d{4}-(0[1-9]|1[0-2])$/.test(item.month);

            return (
              validMonth &&
              item.building &&
              Number.isFinite(item.energy)
            );
          });

        if (!parsed.length) {
          throw new Error(
            "No valid energy records found in CSV."
          );
        }

        // Reject dates outside the actual I-BLEND period.
        const months = parsed.map((item) => item.month);

        const firstMonth = months.reduce((a, b) =>
          a < b ? a : b
        );

        const lastMonth = months.reduce((a, b) =>
          a > b ? a : b
        );

        if (
          firstMonth < "2013-08" ||
          lastMonth > "2017-12"
        ) {
          throw new Error(
            `Incorrect CSV date range detected: ${firstMonth} to ${lastMonth}. Please regenerate monthly_building_energy.csv using the corrected Python script.`
          );
        }

        if (!cancelled) {
          setRows(parsed);
          setLoading(false);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setError(
            error.message || "Unable to load analytics."
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const data = useMemo(() => {
    const monthlyMap = new Map();
    const buildingMap = new Map();

    rows.forEach(({ month, building, energy }) => {
      if (!monthlyMap.has(month)) {
        monthlyMap.set(month, { month });
      }

      const monthEntry = monthlyMap.get(month);

      monthEntry[building] =
        (monthEntry[building] || 0) + energy;

      buildingMap.set(
        building,
        (buildingMap.get(building) || 0) + energy
      );
    });

    const monthly = [...monthlyMap.values()]
      .sort((a, b) => a.month.localeCompare(b.month))
      .map((item) => {
        const total = Object.keys(item)
          .filter((key) => key !== "month")
          .reduce((sum, key) => sum + item[key], 0);

        return {
          ...item,
          label: monthLabel(item.month),
          total,
        };
      });

    const buildings = [...buildingMap.entries()]
      .map(([name, energy]) => ({
        name,
        label: LABELS[name] || name,
        energy,
      }))
      .sort((a, b) => b.energy - a.energy);

    const total = buildings.reduce(
      (sum, item) => sum + item.energy,
      0
    );

    const peak = monthly.reduce(
      (best, item) =>
        !best || item.total > best.total ? item : best,
      null
    );

    return {
      monthly,
      buildings,
      total,
      peak,
    };
  }, [rows]);

  const keys = useMemo(
    () => [...new Set(rows.map((item) => item.building))].sort(),
    [rows]
  );

  if (loading) {
    return (
      <section className="energy-analytics-page">
        <div className="ea-state">
          Loading building-wise energy analytics...
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="energy-analytics-page">
        <div className="ea-error">
          <strong>
            Energy Analytics data could not be loaded
          </strong>

          <p>{error}</p>

          <p>
            Expected file:
            <code> public/data/monthly_building_energy.csv</code>
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="energy-analytics-page">

      {/* HERO HEADER */}

      <header className="ea-hero">
        <div className="ea-hero-content">
          <div className="ea-hero-tag">
            <span className="ea-hero-dot" />
            HISTORICAL ENERGY ANALYTICS
          </div>

          <h1>
            Energy <span>Analytics</span>
          </h1>

          <p>
            Explore building-level electricity consumption,
            monthly demand patterns and energy distribution
            using historical I-BLEND observations.
          </p>

          <div className="ea-hero-meta">
            <span>
              <Building2 size={15} />
              IIIT Delhi · Campus Buildings
            </span>

            <span>
              <Activity size={15} />
              {rows.length.toLocaleString("en-IN")} monthly records
            </span>
          </div>
        </div>

        <div className="ea-hero-art" aria-hidden="true">
          <div className="ea-hero-orbit ea-orbit-one" />
          <div className="ea-hero-orbit ea-orbit-two" />

          <div className="ea-hero-glow" />

          <div className="ea-hero-icon">
            <Zap size={48} />
          </div>

          <div className="ea-hero-building">
            <Building2 size={66} />
          </div>

          <div className="ea-hero-art-caption">
            BUILDINGS × ENERGY
          </div>
        </div>

        <div className="ea-hero-source">
          <CalendarDays size={15} />
          Aug 2013 – Dec 2017
        </div>
      </header>

      <div className="ea-kpi-grid">

        <article className="ea-kpi-card">
          <div className="ea-kpi-icon green">
            <Zap size={19} />
          </div>

          <span>Total observed energy</span>
          <strong>{number(data.total)}</strong>
          <small>kWh across all buildings</small>
        </article>

        <article className="ea-kpi-card">
          <div className="ea-kpi-icon blue">
            <Building2 size={19} />
          </div>

          <span>Buildings analysed</span>
          <strong>
            {String(data.buildings.length).padStart(2, "0")}
          </strong>
          <small>With monthly energy records</small>
        </article>

        <article className="ea-kpi-card">
          <div className="ea-kpi-icon peach">
            <CalendarDays size={19} />
          </div>

          <span>Months covered</span>
          <strong>{data.monthly.length}</strong>
          <small>Monthly aggregated records</small>
        </article>

        <article className="ea-kpi-card">
          <div className="ea-kpi-icon purple">
            <Activity size={19} />
          </div>

          <span>Highest consuming building</span>

          <strong className="ea-kpi-building">
            {data.buildings[0]?.label || "—"}
          </strong>

          <small>
            {number(data.buildings[0]?.energy)} kWh
          </small>
        </article>

      </div>

      <div className="ea-chart-grid">

        {/* MONTHLY STACKED ENERGY CHART */}

        <article className="ea-panel ea-wide">
          <div className="ea-panel-heading">
            <div>
              <span className="ea-panel-kicker">
                MONTHLY PATTERN
              </span>

              <h2>
                Monthly Energy Consumption by Building
              </h2>

              <p>
                Stacked monthly totals show each building's
                contribution to campus demand.
              </p>
            </div>
          </div>

          <div className="ea-chart">
            <ResponsiveContainer width="100%" height={340}>
              <BarChart
                data={data.monthly}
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
                  stroke="#e7ece8"
                />

                <XAxis
                  dataKey="label"
                  tick={{ fill: "#718078", fontSize: 10 }}
                  interval="preserveStartEnd"
                />

                <YAxis
                  tick={{ fill: "#718078", fontSize: 10 }}
                  tickFormatter={(value) =>
                    `${(value / 1000).toFixed(0)}k`
                  }
                />

                <Tooltip
                  formatter={(value, name) => [
                    `${number(value, 1)} kWh`,
                    LABELS[name] || name,
                  ]}
                />

                <Legend
                  formatter={(value) => LABELS[value] || value}
                />

                {keys.map((key, index) => (
                  <Bar
                    key={key}
                    dataKey={key}
                    stackId="energy"
                    fill={COLORS[index % COLORS.length]}
                    maxBarSize={25}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* BUILDING COMPARISON */}

        <article className="ea-panel">
          <div className="ea-panel-heading">
            <div>
              <span className="ea-panel-kicker">
                BUILDING COMPARISON
              </span>

              <h2>Total Energy by Building</h2>

              <p>
                Observed energy over the complete dataset period.
              </p>
            </div>
          </div>

          <div className="ea-chart">
            <ResponsiveContainer width="100%" height={340}>
              <BarChart
                data={data.buildings}
                layout="vertical"
                margin={{
                  top: 8,
                  right: 22,
                  left: 12,
                  bottom: 8,
                }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  horizontal={false}
                  stroke="#e7ece8"
                />

                <XAxis
                  type="number"
                  tick={{ fill: "#718078", fontSize: 10 }}
                  tickFormatter={(value) =>
                    `${(value / 1000000).toFixed(1)}M`
                  }
                />

                <YAxis
                  type="category"
                  dataKey="label"
                  width={92}
                  tick={{ fill: "#66736d", fontSize: 10 }}
                />

                <Tooltip
                  formatter={(value) => [
                    `${number(value, 1)} kWh`,
                    "Energy",
                  ]}
                />

                <Bar
                  dataKey="energy"
                  fill="#5b9c80"
                  radius={[0, 5, 5, 0]}
                  maxBarSize={22}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* BUILDING DISTRIBUTION */}

        <article className="ea-panel">
          <div className="ea-panel-heading">
            <div>
              <span className="ea-panel-kicker">
                CONSUMPTION SHARE
              </span>

              <h2>Building-wise Distribution</h2>

              <p>
                Share of total observed energy consumption.
              </p>
            </div>
          </div>

          <div className="ea-chart ea-pie-chart">
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={data.buildings}
                  dataKey="energy"
                  nameKey="label"
                  cx="50%"
                  cy="48%"
                  innerRadius={62}
                  outerRadius={100}
                  paddingAngle={2}
                >
                  {data.buildings.map((item, index) => (
                    <Cell
                      key={item.name}
                      fill={COLORS[index % COLORS.length]}
                    />
                  ))}
                </Pie>

                <Tooltip
                  formatter={(value, name) => [
                    `${number(value, 1)} kWh`,
                    name,
                  ]}
                />

                <Legend
                  layout="horizontal"
                  verticalAlign="bottom"
                  align="center"
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* MONTHLY TOTAL ENERGY TREND */}

        <article className="ea-panel ea-wide">
          <div className="ea-panel-heading">
            <div>
              <span className="ea-panel-kicker">
                CAMPUS DEMAND
              </span>

              <h2>Monthly Total Energy Trend</h2>

              <p>
                Combined observed monthly energy across
                available buildings.
              </p>
            </div>

            {data.peak && (
              <div className="ea-peak-chip">
                Peak month
                <strong>{data.peak.label}</strong>
              </div>
            )}
          </div>

          <div className="ea-chart">
            <ResponsiveContainer width="100%" height={290}>
              <LineChart
                data={data.monthly}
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
                  stroke="#e7ece8"
                />

                <XAxis
                  dataKey="label"
                  tick={{ fill: "#718078", fontSize: 10 }}
                  interval="preserveStartEnd"
                />

                <YAxis
                  tick={{ fill: "#718078", fontSize: 10 }}
                  tickFormatter={(value) =>
                    `${(value / 1000).toFixed(0)}k`
                  }
                />

                <Tooltip
                  formatter={(value) => [
                    `${number(value, 1)} kWh`,
                    "Total energy",
                  ]}
                />

                <Line
                  type="monotone"
                  dataKey="total"
                  name="Total energy"
                  stroke="#4d9275"
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </article>

      </div>

      <div className="ea-method-note">
        <strong>Data interpretation</strong>

        <p>
          Monthly energy is calculated from one-minute power
          readings using Power (W) ÷ 60,000. Missing readings
          are excluded from aggregation, not assumed to be
          zero. These charts represent historical observed
          consumption, not live sensor monitoring.
        </p>
      </div>

    </section>
  );
}
