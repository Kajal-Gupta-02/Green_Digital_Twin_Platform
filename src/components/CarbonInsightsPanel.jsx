
import { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

import {
  Leaf,
  Factory,
  TrendingUp,
  Building2,
} from "lucide-react";

import "./CarbonInsightsPanel.css";

const EMISSION_FACTORS = {
  "2013-14": 0.774,
  "2014-15": 0.779,
  "2015-16": 0.774,
  "2016-17": 0.770,
  "2017-18": 0.754,
};

const COLORS = [
  "#16856b", "#49a78b", "#82c9a9", "#b4dfc6",
  "#e0b65c", "#d98b55", "#7797bd", "#9279b9", "#9ca3af",
];

function getFinancialYear(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  const startYear = monthNumber >= 4 ? year : year - 1;
  return `${startYear}-${String(startYear + 1).slice(-2)}`;
}

function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/);
  const headers = lines[0].split(",").map((item) => item.trim());

  return lines.slice(1).filter(Boolean).map((line) => {
    const values = line.split(",");
    return Object.fromEntries(
      headers.map((header, index) => [header, values[index]?.trim()])
    );
  });
}

export default function CarbonInsightsPanel() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/data/monthly_building_energy.csv")
      .then((response) => {
        if (!response.ok) {
          throw new Error("Could not load monthly energy data.");
        }
        return response.text();
      })
      .then((text) => {
        const parsed = parseCSV(text)
          .map((row) => ({
            month: row.month,
            building: row.building,
            energy: Number(row.energy_kwh),
          }))
          .filter(
            (row) =>
              row.month &&
              row.building &&
              Number.isFinite(row.energy) &&
              row.energy >= 0
          );

        setRows(parsed);
        setError("");
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const data = useMemo(() => {
    const monthly = {};
    const buildings = {};

    rows.forEach(({ month, building, energy }) => {
      const factor = EMISSION_FACTORS[getFinancialYear(month)];
      if (!factor) return;

      const co2 = energy * factor;

      if (!monthly[month]) {
        monthly[month] = { month, energy: 0, co2: 0 };
      }
      monthly[month].energy += energy;
      monthly[month].co2 += co2;

      if (!buildings[building]) {
        buildings[building] = { building, energy: 0, co2: 0 };
      }
      buildings[building].energy += energy;
      buildings[building].co2 += co2;
    });

    const monthlyData = Object.values(monthly).sort((a, b) =>
      a.month.localeCompare(b.month)
    );

    const buildingData = Object.values(buildings).sort(
      (a, b) => b.co2 - a.co2
    );

    const totalEnergy = buildingData.reduce(
      (sum, item) => sum + item.energy,
      0
    );

    const totalCO2 = buildingData.reduce(
      (sum, item) => sum + item.co2,
      0
    );

    return {
      monthlyData,
      buildingData,
      totalEnergy,
      totalCO2,
      highestBuilding: buildingData[0],
      averageFactor: totalEnergy ? totalCO2 / totalEnergy : 0,
    };
  }, [rows]);

  if (loading) {
    return (
      <div className="carbon-page">
        <div className="carbon-state">
          Loading carbon insights...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="carbon-page">
        <div className="carbon-state carbon-error">
          {error}
          <p>Check that monthly_building_energy.csv exists in public/data.</p>
        </div>
      </div>
    );
  }

  if (!data.monthlyData.length) {
    return (
      <div className="carbon-page">
        <div className="carbon-state">
          No carbon data is available.
        </div>
      </div>
    );
  }

  const formatNumber = (value) =>
    new Intl.NumberFormat("en-IN", {
      maximumFractionDigits: 2,
    }).format(value);

  const chartAxis = {
    fontSize: 10,
    fill: "var(--carbon-chart-muted)",
  };

  const tooltipStyle = {
    background: "var(--carbon-tooltip-bg)",
    border: "1px solid var(--carbon-tooltip-border)",
    borderRadius: "10px",
    color: "var(--carbon-text)",
    boxShadow: "var(--carbon-tooltip-shadow)",
  };

  return (
    <section className="carbon-page">

      {/* FIXED DARK HERO HEADER */}

      <div className="carbon-heading">
        <div className="carbon-hero-content">
          <span className="carbon-eyebrow">
            SUSTAINABILITY ANALYTICS
          </span>

          <h2>Carbon Insights</h2>

          <p>
            Estimated carbon emissions calculated from historical
            building energy consumption.
          </p>
        </div>

        <div className="carbon-heading-icon">
          <Leaf size={25} />
        </div>

        <div className="carbon-hero-decoration" aria-hidden="true">
          <div className="carbon-hero-orbit">
            <span />
          </div>
          <div className="carbon-hero-bars">
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
      </div>

      {/* KPI CARDS */}

      <div className="carbon-kpi-grid">
        <article className="carbon-kpi">
          <span>
            <Factory size={18} />
            Total CO₂ emissions
          </span>

          <strong>
            {formatNumber(data.totalCO2 / 1000)}
            <small>tonnes</small>
          </strong>

          <p>Estimated emissions across all buildings</p>
        </article>

        <article className="carbon-kpi">
          <span>
            <TrendingUp size={18} />
            Energy analysed
          </span>

          <strong>
            {formatNumber(data.totalEnergy)}
            <small>kWh</small>
          </strong>

          <p>Observed energy represented in the monthly dataset</p>
        </article>

        <article className="carbon-kpi">
          <span>
            <Building2 size={18} />
            Highest emitter
          </span>

          <strong className="carbon-building-name">
            {data.highestBuilding?.building || "N/A"}
          </strong>

          <p>
            {formatNumber((data.highestBuilding?.co2 || 0) / 1000)}
            {" "}tonnes CO₂
          </p>
        </article>

        <article className="carbon-kpi">
          <span>
            <Leaf size={18} />
            Average emission factor
          </span>

          <strong>
            {data.averageFactor.toFixed(3)}
            <small>kg/kWh</small>
          </strong>

          <p>Weighted average of the applied annual factors</p>
        </article>
      </div>

      {/* CHART GRID */}

      <div className="carbon-chart-grid">

        {/* MONTHLY EMISSIONS */}

        <article className="carbon-panel carbon-wide">
          <div className="carbon-panel-heading">
            <div>
              <span className="carbon-panel-label">
                EMISSIONS TREND
              </span>
              <h3>Monthly CO₂ Emissions</h3>
              <p>
                Estimated emissions over the available historical period
              </p>
            </div>
          </div>

          <div className="carbon-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.monthlyData}>
                <defs>
                  <linearGradient
                    id="carbonFill"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor="#16856b"
                      stopOpacity={0.3}
                    />
                    <stop
                      offset="100%"
                      stopColor="#16856b"
                      stopOpacity={0.02}
                    />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--carbon-chart-grid)"
                />

                <XAxis
                  dataKey="month"
                  minTickGap={30}
                  tick={{ ...chartAxis }}
                  axisLine={{ stroke: "var(--carbon-chart-axis)" }}
                  tickLine={{ stroke: "var(--carbon-chart-axis)" }}
                />

                <YAxis
                  tick={{ ...chartAxis }}
                  axisLine={{ stroke: "var(--carbon-chart-axis)" }}
                  tickLine={{ stroke: "var(--carbon-chart-axis)" }}
                />

                <Tooltip
                  contentStyle={tooltipStyle}
                  labelStyle={{ color: "var(--carbon-text)" }}
                  formatter={(value) => [
                    `${formatNumber(value)} kg`,
                    "CO₂ emissions",
                  ]}
                />

                <Area
                  type="monotone"
                  dataKey="co2"
                  name="CO₂ emissions"
                  stroke="#16856b"
                  fill="url(#carbonFill)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* BUILDING EMISSION SHARE */}

        <article className="carbon-panel">
          <div className="carbon-panel-heading">
            <div>
              <span className="carbon-panel-label">
                DISTRIBUTION
              </span>
              <h3>Building Emission Share</h3>
              <p>Contribution by building</p>
            </div>
          </div>

          <div className="carbon-chart carbon-donut">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.buildingData}
                  dataKey="co2"
                  nameKey="building"
                  innerRadius={58}
                  outerRadius={92}
                  paddingAngle={2}
                >
                  {data.buildingData.map((item, index) => (
                    <Cell
                      key={item.building}
                      fill={COLORS[index % COLORS.length]}
                    />
                  ))}
                </Pie>

                <Tooltip
                  contentStyle={tooltipStyle}
                  labelStyle={{ color: "var(--carbon-text)" }}
                  formatter={(value) =>
                    `${formatNumber(value / 1000)} tonnes`
                  }
                />

                <Legend
                  wrapperStyle={{
                    color: "var(--carbon-chart-muted)",
                    fontSize: "11px",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* BUILDING-WISE EMISSIONS */}

        <article className="carbon-panel carbon-wide">
          <div className="carbon-panel-heading">
            <div>
              <span className="carbon-panel-label">
                BUILDING COMPARISON
              </span>
              <h3>Building-wise CO₂ Emissions</h3>
              <p>Comparison of estimated emissions in tonnes</p>
            </div>
          </div>

          <div className="carbon-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.buildingData}
                margin={{ bottom: 35 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--carbon-chart-grid)"
                />

                <XAxis
                  dataKey="building"
                  angle={-25}
                  textAnchor="end"
                  interval={0}
                  tick={{ ...chartAxis }}
                  axisLine={{ stroke: "var(--carbon-chart-axis)" }}
                  tickLine={{ stroke: "var(--carbon-chart-axis)" }}
                />

                <YAxis
                  tick={{ ...chartAxis }}
                  axisLine={{ stroke: "var(--carbon-chart-axis)" }}
                  tickLine={{ stroke: "var(--carbon-chart-axis)" }}
                />

                <Tooltip
                  contentStyle={tooltipStyle}
                  labelStyle={{ color: "var(--carbon-text)" }}
                  formatter={(value) =>
                    `${formatNumber(value / 1000)} tonnes`
                  }
                />

                <Bar
                  dataKey="co2"
                  name="CO₂ emissions"
                  fill="#16856b"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

      </div>

      {/* KEY INSIGHT */}

      <article className="carbon-insight">
        <div className="carbon-insight-icon">
          <Leaf size={21} />
        </div>

        <div>
          <span className="carbon-panel-label">
            DATA-DRIVEN OBSERVATION
          </span>

          <h3>Key Carbon Insight</h3>

          <p>
            {data.highestBuilding
              ? `${data.highestBuilding.building} is the largest contributor to estimated emissions in the analysed dataset. It accounts for ${((data.highestBuilding.co2 / data.totalCO2) * 100).toFixed(1)}% of the calculated total.`
              : "Building-level carbon insights are not available."}
          </p>
        </div>
      </article>

      {/* METHODOLOGY NOTE */}

      <p className="carbon-method-note">
        <strong>Methodology:</strong> CO₂ (kg) = Energy (kWh) × applicable
        CEA grid emission factor. Annual factors are selected using the
        financial year of each month. Missing energy readings are not
        imputed. Results are estimates based on the available historical
        dataset.
      </p>

    </section>
  );
}
