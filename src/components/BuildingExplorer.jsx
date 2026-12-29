
import { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

import {
  Building2,
  Zap,
  Leaf,
  TrendingUp,
  CalendarDays,
  ArrowUpRight,
} from "lucide-react";

import { buildingEnergyData } from "../data/dashboardData";
import "./BuildingExplorer.css";

const BUILDINGS = [
  { label: "Academic", value: "Academic" },
  { label: "Boys Main", value: "Boys_main" },
  { label: "Boys Backup", value: "Boys_backup" },
  { label: "Facilities", value: "Facilities" },
  { label: "Girls Main", value: "Girls_main" },
  { label: "Girls Backup", value: "Girls_backup" },
  { label: "Lecture", value: "Lecture" },
  { label: "Library", value: "Library" },
  { label: "Mess", value: "Mess" },
];

const formatNumber = (value, decimals = 0) =>
  Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
  });

const formatMonth = (month) => {
  const [year, monthNumber] = month.split("-");

  return new Date(
    Number(year),
    Number(monthNumber) - 1,
    1
  ).toLocaleDateString("en-IN", {
    month: "short",
    year: "2-digit",
  });
};

export default function BuildingExplorer() {
  const [selectedBuilding, setSelectedBuilding] =
    useState("Academic");

  const [monthlyRows, setMonthlyRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/data/monthly_building_energy.csv")
      .then((response) => {
        if (!response.ok) {
          throw new Error("Monthly building energy CSV could not be loaded.");
        }

        return response.text();
      })
      .then((csv) => {
        const lines = csv.trim().split(/\r?\n/);

        const headers = lines[0]
          .split(",")
          .map((item) => item.trim());

        const monthIndex = headers.indexOf("month");
        const buildingIndex = headers.indexOf("building");
        const energyIndex = headers.indexOf("energy_kwh");

        if (
          monthIndex === -1 ||
          buildingIndex === -1 ||
          energyIndex === -1
        ) {
          throw new Error("Invalid monthly energy CSV format.");
        }

        const parsed = lines.slice(1).map((line) => {
          const values = line.split(",");

          return {
            month: values[monthIndex]?.trim(),
            building: values[buildingIndex]?.trim(),
            energy: Number(values[energyIndex]),
          };
        }).filter((item) =>
          item.month &&
          item.building &&
          Number.isFinite(item.energy)
        );

        setMonthlyRows(parsed);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  const analytics = useMemo(() => {
    const selected = BUILDINGS.find(
      (building) => building.value === selectedBuilding
    );

    const buildingLabel = selected?.label || selectedBuilding;

    const monthly = monthlyRows
      .filter((item) => item.building === selectedBuilding)
      .sort((a, b) => a.month.localeCompare(b.month))
      .map((item) => ({
        month: item.month,
        label: formatMonth(item.month),
        energy: item.energy,
      }));

    const totalEnergy = monthly.reduce(
      (sum, item) => sum + item.energy,
      0
    );

    const carbonData = buildingEnergyData.find(
      (item) => item.name === buildingLabel
    );

    const carbon = carbonData?.co2 || 0;

    const campusEnergy = buildingEnergyData.reduce(
      (sum, item) => sum + item.energy,
      0
    );

    const share = campusEnergy
      ? (totalEnergy / campusEnergy) * 100
      : 0;

    const peakMonth = monthly.reduce(
      (highest, current) =>
        !highest || current.energy > highest.energy
          ? current
          : highest,
      null
    );

    const lowestMonth = monthly.reduce(
      (lowest, current) =>
        !lowest || current.energy < lowest.energy
          ? current
          : lowest,
      null
    );

    const comparison = buildingEnergyData
      .map((item) => ({
        name: item.name,
        energy: item.energy,
      }))
      .sort((a, b) => b.energy - a.energy);

    const rank =
      comparison.findIndex(
        (item) => item.name === buildingLabel
      ) + 1;

    return {
      buildingLabel,
      monthly,
      totalEnergy,
      carbon,
      share,
      peakMonth,
      lowestMonth,
      comparison,
      rank,
    };
  }, [monthlyRows, selectedBuilding]);

  if (loading) {
    return (
      <div className="building-explorer">
        <div className="be-message">
          Loading building analytics...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="building-explorer">
        <div className="be-error">
          <h3>Unable to load Building Explorer</h3>
          <p>{error}</p>
          <p>
            Check that monthly_building_energy.csv
            exists inside public/data.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="building-explorer">

      {/* FIXED DARK HERO HEADER */}

      <div className="be-header">
        <div className="be-hero-content">
          <span className="be-eyebrow">
            BUILDING PERFORMANCE
          </span>

          <h1>Building Explorer</h1>

          <p>
            Explore historical energy consumption and
            carbon footprint for individual campus buildings.
          </p>
        </div>

        <div className="be-selector">
          <Building2 size={18} />

          <select
            value={selectedBuilding}
            onChange={(event) =>
              setSelectedBuilding(event.target.value)
            }
          >
            {BUILDINGS.map((building) => (
              <option
                key={building.value}
                value={building.value}
              >
                {building.label}
              </option>
            ))}
          </select>
        </div>

        <div className="be-hero-decoration" aria-hidden="true">
          <div className="be-hero-orbit">
            <div className="be-orbit-dot" />
          </div>
          <div className="be-hero-bars">
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
      </div>

      {/* KPI CARDS */}

      <div className="be-kpi-grid">

        <div className="be-kpi">
          <div className="be-kpi-top">
            <span>Total Energy Consumption</span>
            <div className="be-icon green">
              <Zap size={18} />
            </div>
          </div>

          <h2>{formatNumber(analytics.totalEnergy)}</h2>
          <p>kWh · Historical observed energy</p>
        </div>

        <div className="be-kpi">
          <div className="be-kpi-top">
            <span>Estimated Carbon Emissions</span>
            <div className="be-icon peach">
              <Leaf size={18} />
            </div>
          </div>

          <h2>{formatNumber(analytics.carbon, 2)}</h2>
          <p>Tonnes CO₂</p>
        </div>

        <div className="be-kpi">
          <div className="be-kpi-top">
            <span>Campus Energy Share</span>
            <div className="be-icon blue">
              <TrendingUp size={18} />
            </div>
          </div>

          <h2>{formatNumber(analytics.share, 1)}%</h2>
          <p>Share of total campus energy</p>
        </div>

        <div className="be-kpi">
          <div className="be-kpi-top">
            <span>Consumption Rank</span>
            <div className="be-icon purple">
              <Building2 size={18} />
            </div>
          </div>

          <h2>#{analytics.rank}</h2>
          <p>Among 9 monitored buildings</p>
        </div>

      </div>

      {/* MONTHLY ENERGY TREND */}

      <div className="be-panel">
        <div className="be-panel-header">
          <div>
            <span className="be-panel-label">
              HISTORICAL TREND
            </span>

            <h2>Monthly Energy Consumption</h2>

            <p>
              {analytics.buildingLabel} building
              · Aug 2013 – Dec 2017
            </p>
          </div>

          {analytics.peakMonth && (
            <div className="be-peak">
              <CalendarDays size={16} />

              <div>
                <span>Highest consumption</span>
                <strong>{analytics.peakMonth.label}</strong>
              </div>
            </div>
          )}
        </div>

        <div className="be-chart">
          <ResponsiveContainer width="100%" height={320}>
            <AreaChart
              data={analytics.monthly}
              margin={{
                top: 10,
                right: 15,
                left: 5,
                bottom: 5,
              }}
            >
              <defs>
                <linearGradient
                  id="buildingEnergyGradient"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor="#57967b"
                    stopOpacity={0.3}
                  />

                  <stop
                    offset="100%"
                    stopColor="#57967b"
                    stopOpacity={0.02}
                  />
                </linearGradient>
              </defs>

              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="var(--be-chart-grid)"
              />

              <XAxis
                dataKey="label"
                tick={{
                  fontSize: 10,
                  fill: "var(--be-chart-muted)",
                }}
                interval="preserveStartEnd"
                axisLine={{ stroke: "var(--be-chart-axis)" }}
                tickLine={{ stroke: "var(--be-chart-axis)" }}
              />

              <YAxis
                tick={{
                  fontSize: 10,
                  fill: "var(--be-chart-muted)",
                }}
                tickFormatter={(value) =>
                  `${(value / 1000).toFixed(0)}k`
                }
                axisLine={{ stroke: "var(--be-chart-axis)" }}
                tickLine={{ stroke: "var(--be-chart-axis)" }}
              />

              <Tooltip
                contentStyle={{
                  background: "var(--be-tooltip-bg)",
                  border: "1px solid var(--be-tooltip-border)",
                  borderRadius: "10px",
                  color: "var(--be-text)",
                  boxShadow: "var(--be-tooltip-shadow)",
                }}
                labelStyle={{
                  color: "var(--be-text)",
                  fontWeight: 600,
                }}
                itemStyle={{
                  color: "var(--be-chart-line)",
                }}
                formatter={(value) => [
                  `${formatNumber(value, 2)} kWh`,
                  "Energy",
                ]}
              />

              <Area
                type="monotone"
                dataKey="energy"
                stroke="#57967b"
                strokeWidth={2.5}
                fill="url(#buildingEnergyGradient)"
                activeDot={{ r: 5 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* BUILDING COMPARISON */}

      <div className="be-panel">
        <div className="be-panel-header">
          <div>
            <span className="be-panel-label">
              CAMPUS COMPARISON
            </span>

            <h2>Energy Consumption by Building</h2>

            <p>
              Selected building highlighted in the
              comparison of all nine buildings.
            </p>
          </div>
        </div>

        <div className="be-chart">
          <ResponsiveContainer width="100%" height={350}>
            <BarChart
              data={analytics.comparison}
              layout="vertical"
              margin={{
                top: 5,
                right: 25,
                left: 10,
                bottom: 5,
              }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                horizontal={false}
                stroke="var(--be-chart-grid)"
              />

              <XAxis
                type="number"
                tick={{
                  fontSize: 10,
                  fill: "var(--be-chart-muted)",
                }}
                tickFormatter={(value) =>
                  `${(value / 1000000).toFixed(1)}M`
                }
                axisLine={{ stroke: "var(--be-chart-axis)" }}
                tickLine={{ stroke: "var(--be-chart-axis)" }}
              />

              <YAxis
                type="category"
                dataKey="name"
                width={100}
                tick={{
                  fontSize: 11,
                  fill: "var(--be-chart-muted)",
                }}
                axisLine={{ stroke: "var(--be-chart-axis)" }}
                tickLine={{ stroke: "var(--be-chart-axis)" }}
              />

              <Tooltip
                contentStyle={{
                  background: "var(--be-tooltip-bg)",
                  border: "1px solid var(--be-tooltip-border)",
                  borderRadius: "10px",
                  color: "var(--be-text)",
                  boxShadow: "var(--be-tooltip-shadow)",
                }}
                labelStyle={{
                  color: "var(--be-text)",
                  fontWeight: 600,
                }}
                itemStyle={{
                  color: "var(--be-chart-line)",
                }}
                formatter={(value) => [
                  `${formatNumber(value, 2)} kWh`,
                  "Energy",
                ]}
              />

              <Bar
                dataKey="energy"
                radius={[0, 5, 5, 0]}
                barSize={23}
                fill="#9bb8a7"
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ANALYTICAL INSIGHTS */}

      <div className="be-insights">
        <div className="be-insights-header">
          <div className="be-icon green">
            <TrendingUp size={18} />
          </div>

          <div>
            <span className="be-panel-label">
              DATA-DRIVEN OBSERVATIONS
            </span>

            <h2>Building Insights</h2>
          </div>
        </div>

        <div className="be-insight-grid">

          <div className="be-insight-card">
            <span>01</span>
            <h3>Consumption Position</h3>

            <p>
              {analytics.buildingLabel} ranks
              #{analytics.rank} among the nine
              buildings based on total energy
              consumption.
            </p>
          </div>

          <div className="be-insight-card">
            <span>02</span>
            <h3>Peak Consumption Month</h3>

            <p>
              {analytics.peakMonth
                ? `${analytics.peakMonth.label} recorded the highest monthly consumption with ${formatNumber(analytics.peakMonth.energy, 2)} kWh.`
                : "Monthly peak data is unavailable."}
            </p>
          </div>

          <div className="be-insight-card">
            <span>03</span>
            <h3>Campus Contribution</h3>

            <p>
              This building accounts for approximately{" "}
              {formatNumber(analytics.share, 1)}%
              of the campus's total observed energy
              consumption.
            </p>
          </div>

        </div>
      </div>

      {/* DATA SCOPE */}

      <div className="be-data-note">
        <ArrowUpRight size={16} />

        <p>
          Analysis is based on historical I-BLEND
          electricity readings. Missing readings are
          excluded from aggregation. Carbon emissions
          are estimated using the project's emission
          factor methodology. This module does not
          represent live IoT monitoring.
        </p>
      </div>

    </div>
  );
}
