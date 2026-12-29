
import RecommendationPanel from "./components/RecommendationPanel";
import ForecastPanel from "./components/ForecastPanel";
import EnergyAnalyticsPanel from "./components/EnergyAnalyticsPanel";
import BuildingExplorer from "./components/BuildingExplorer";
import CarbonInsightsPanel from "./components/CarbonInsightsPanel";
import ReportsPanel from "./components/ReportsPanel";
import NotificationCenter from "./components/NotificationCenter";
import { useEffect, useMemo, useState } from "react";
import WeatherAnalyticsPanel from "./components/WeatherAnalyticsPanel";
import BDG2Dashboard from "./components/BDG2Dashboard";

import {
  LayoutDashboard,
  Activity,
  Building2,
  LineChart as LineChartIcon,
  Leaf,
  Lightbulb,
  FileText,
  ChevronDown,
  ArrowUpRight,
  Zap,
  Cloud,
  Sparkles,
  CalendarDays,
  TrendingUp,
  BarChart3,
  Wind,
  Clock3,
  Sun,
  Moon,
} from "lucide-react";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Area,
  AreaChart,
} from "recharts";

import { buildingEnergyData } from "./data/dashboardData";
import "./App.css";

function App() {
  const [activeSection, setActiveSection] = useState("Dashboard");
  const [monthlyData, setMonthlyData] = useState([]);

  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("gdt-theme") || "light";
    } catch {
      return "light";
    }
  });

  // Selected BDG2 building
  const [selectedBDG2Building, setSelectedBDG2Building] = useState(
    "Robin_education_Zenia",
  );

  const isBDG2 = activeSection === "BDG2 Analytics";

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);

    try {
      localStorage.setItem("gdt-theme", theme);
    } catch {
      // Theme still works for the current session if storage is unavailable.
    }
  }, [theme]);

  function formatMonth(month) {
    const [year, monthNumber] = month.split("-");

    const date = new Date(Number(year), Number(monthNumber) - 1, 1);

    return date.toLocaleDateString("en-US", {
      month: "short",
      year: "2-digit",
    });
  }

  useEffect(() => {
    fetch("/data/academic_monthly_carbon.csv")
      .then((response) => {
        if (!response.ok) {
          throw new Error("Unable to load monthly dataset");
        }

        return response.text();
      })
      .then((text) => {
        const rows = text.trim().split("\n");

        const parsed = rows
          .slice(1)
          .filter((row) => row.trim() !== "")
          .map((row) => {
            const [month, energy, co2Kg, co2Tonnes] = row.split(",");

            return {
              month,
              energy: Number(energy),
              co2Kg: Number(co2Kg),
              co2: Number(co2Tonnes),
              label: formatMonth(month),
            };
          });

        setMonthlyData(parsed);
      })
      .catch((error) => {
        console.error("Monthly dataset error:", error);
      });
  }, []);

  const topBuildings = useMemo(() => {
    return [...buildingEnergyData].sort((a, b) => b.co2 - a.co2).slice(0, 3);
  }, []);

  const monthlyPeak = useMemo(() => {
    if (!monthlyData.length) return null;

    return monthlyData.reduce((max, item) =>
      item.energy > max.energy ? item : max,
    );
  }, [monthlyData]);

  return (
    <div className={`app-shell theme-${theme}`} data-theme={theme}>
      {/* =====================================================
          SIDEBAR
      ===================================================== */}

      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Leaf size={28} strokeWidth={1.8} />
          </div>

          <div className="brand-text">
            <h2>
              Green
              <br />
              Digital Twin
            </h2>

            <span>Smart Building Platform</span>
          </div>
        </div>

        <div className="sidebar-section">
          <div className="sidebar-label">MAIN MENU</div>

          <nav className="navigation">
            <button
              className={`nav-item ${activeSection === "Dashboard" ? "active" : ""}`}
              onClick={() => setActiveSection("Dashboard")}
            >
              <LayoutDashboard size={19} />
              <span>Dashboard</span>
            </button>

            <button
              className={`nav-item ${activeSection === "Energy Analytics" ? "active" : ""}`}
              onClick={() => setActiveSection("Energy Analytics")}
            >
              <Activity size={19} />
              <span>Energy Analytics</span>
            </button>

            <button
              className={`nav-item ${activeSection === "Weather Analytics" ? "active" : ""}`}
              onClick={() => setActiveSection("Weather Analytics")}
            >
              <Cloud size={19} />
              <span>Weather Analytics</span>
            </button>

            <button
              className={`nav-item ${activeSection === "BDG2 Analytics" ? "active" : ""}`}
              onClick={() => setActiveSection("BDG2 Analytics")}
            >
              <BarChart3 size={19} />
              <span>BDG2 Analytics</span>
            </button>

            <button
              className={`nav-item ${activeSection === "Buildings" ? "active" : ""}`}
              onClick={() => setActiveSection("Buildings")}
            >
              <Building2 size={19} />
              <span>Buildings</span>
            </button>

            <button
              className={`nav-item ${activeSection === "Forecast" ? "active" : ""}`}
              onClick={() => setActiveSection("Forecast")}
            >
              <LineChartIcon size={19} />
              <span>Forecast</span>
            </button>

            <button
              className={`nav-item ${activeSection === "Carbon Insights" ? "active" : ""}`}
              onClick={() => setActiveSection("Carbon Insights")}
            >
              <Leaf size={19} />
              <span>Carbon Insights</span>
            </button>

            <button
              className={`nav-item ${activeSection === "Recommendations" ? "active" : ""}`}
              onClick={() => setActiveSection("Recommendations")}
            >
              <Lightbulb size={19} />
              <span>Recommendations</span>
            </button>

            <button
              className={`nav-item ${activeSection === "Reports" ? "active" : ""}`}
              onClick={() => setActiveSection("Reports")}
            >
              <FileText size={19} />
              <span>Reports</span>
            </button>
          </nav>
        </div>

        <div className="data-snapshot-card">
          <div className="snapshot-heading">
            <span>Platform Data Snapshot</span>
            <Activity size={14} />
          </div>

          <div className="snapshot-stat">
            <strong>{isBDG2 ? "03" : "09"}</strong>
            <span>{isBDG2 ? "Selected buildings" : "Building channels"}</span>
          </div>

          <div className="snapshot-divider"></div>

          <div className="snapshot-detail">
            <span>Dataset</span>
            <strong>
              {isBDG2 ? "BDG2 · Building Genome" : "I-BLEND · IIIT Delhi"}
            </strong>
          </div>

          <div className="snapshot-detail">
            <span>Historical period</span>
            <strong>{isBDG2 ? "2016 – 2017" : "2013 – 2017"}</strong>
          </div>

          <div className="snapshot-divider"></div>

          <div className="snapshot-capabilities">
            <span>Platform capabilities</span>
            <p>
              {isBDG2
                ? "Building · Model Comparison · Prediction"
                : "Energy · Weather · Forecast · Carbon"}
            </p>
          </div>

          <p className="snapshot-note">
            Historical-data-driven building energy intelligence.
          </p>
        </div>
      </aside>

      {/* =====================================================
          MAIN
      ===================================================== */}

      <main className="main-content">
        {/* TOP BAR */}

        <header className="topbar">
          <div className="topbar-actions">
            <div className="date-selector-wrapper">
              <div
                className="date-chip date-chip-static"
                aria-label="Historical dataset period"
              >
                <CalendarDays size={17} />

                <span>
                  {isBDG2
                    ? "01 Jan 2016 — 31 Dec 2017"
                    : "10 Aug 2013 — 31 Dec 2017"}
                </span>
              </div>
            </div>

            <button
              className="theme-toggle"
              type="button"
              onClick={() =>
                setTheme((current) => (current === "light" ? "dark" : "light"))
              }
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
            >
              {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}

              <span>{theme === "light" ? "Dark mode" : "Light mode"}</span>
            </button>

            <NotificationCenter />

            <div
              className="profile-avatar"
              title="Green Digital Twin"
              aria-label="Green Digital Twin"
            >
              <Leaf size={20} />
            </div>
          </div>
        </header>

        {/* =====================================================
            SECTION ROUTING
        ===================================================== */}

        {activeSection === "BDG2 Analytics" ? (
          <BDG2Dashboard
            selectedBuilding={selectedBDG2Building}
            onBuildingChange={setSelectedBDG2Building}
          />
        ) : activeSection === "Buildings" ? (
          <BuildingExplorer />
        ) : activeSection === "Forecast" ? (
          <ForecastPanel />
        ) : activeSection === "Energy Analytics" ? (
          <EnergyAnalyticsPanel />
        ) : activeSection === "Weather Analytics" ? (
          <WeatherAnalyticsPanel />
        ) : activeSection === "Carbon Insights" ? (
          <CarbonInsightsPanel />
        ) : activeSection === "Recommendations" ? (
          <RecommendationPanel />
        ) : activeSection === "Reports" ? (
          <ReportsPanel />
        ) : (
          <>
            {/* =====================================================
                HERO
            ===================================================== */}

            <section className="hero-section">
              <div className="hero-copy">
                <div className="hero-eyebrow">
                  <span></span>
                  GREEN INTELLIGENCE PLATFORM
                </div>

                <h1>
                  Greener campuses.
                  <br />
                  <em>Smarter decisions.</em>
                </h1>

                <p>
                  Data-driven energy intelligence, predictive analytics and
                  carbon insights for smarter building management.
                </p>

                <div className="hero-buttons">
                  <button
                    className="primary-button"
                    type="button"
                    onClick={() => setActiveSection("Energy Analytics")}
                  >
                    Explore Analytics
                    <ArrowUpRight size={17} />
                  </button>

                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => setActiveSection("Reports")}
                  >
                    <FileText size={17} />
                    View Report
                  </button>
                </div>
              </div>

              {/* DIGITAL TWIN VISUAL */}

              <div className="hero-visual">
                <div className="hero-glow"></div>

                <div className="building-scene">
                  <div className="tree tree-one"></div>
                  <div className="tree tree-two"></div>
                  <div className="tree tree-three"></div>

                  <div className="building building-back">
                    <span></span>
                    <span></span>
                    <span></span>
                    <span></span>
                  </div>

                  <div className="building building-main">
                    <div className="building-roof"></div>

                    <div className="building-windows">
                      <i></i>
                      <i></i>
                      <i></i>
                      <i></i>
                      <i></i>
                      <i></i>
                      <i></i>
                      <i></i>
                    </div>

                    <div className="building-door"></div>
                  </div>

                  <div className="building building-small">
                    <span></span>
                    <span></span>
                    <span></span>
                    <span></span>
                  </div>
                </div>

                <div className="building-badge">
                  <div className="badge-number">9</div>

                  <div>
                    <strong>Buildings</strong>
                    <span>Analysed</span>
                  </div>
                </div>

                <div className="dataset-badge">
                  <div className="dataset-icon">
                    <Cloud size={17} />
                  </div>

                  <div>
                    <small>DATASET SOURCE</small>
                    <strong>I-BLEND / IIIT Delhi</strong>
                    <span>1-minute resolution</span>
                  </div>
                </div>
              </div>
            </section>

            {/* =====================================================
                KPI CARDS
            ===================================================== */}

            <section className="kpi-grid">
              <div className="metric-card energy-card">
                <div className="metric-top">
                  <div className="metric-icon green-icon">
                    <Zap size={20} />
                  </div>

                  <span className="metric-label">Total Energy Consumption</span>
                </div>

                <div className="metric-value">3,780,762.91</div>

                <div className="metric-unit">kWh observed</div>

                <div className="mini-sparkline">
                  <span></span>
                  <span></span>
                  <span></span>
                  <span></span>
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
              </div>

              <div className="metric-card carbon-card">
                <div className="metric-top">
                  <div className="metric-icon blue-icon">
                    <Cloud size={20} />
                  </div>

                  <span className="metric-label">Total CO₂ Emissions</span>
                </div>

                <div className="metric-value">2,910.04</div>

                <div className="metric-unit">tonnes CO₂</div>

                <div className="mini-sparkline blue-spark">
                  <span></span>
                  <span></span>
                  <span></span>
                  <span></span>
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
              </div>

              <div className="metric-card building-card">
                <div className="metric-top">
                  <div className="metric-icon peach-icon">
                    <Building2 size={20} />
                  </div>

                  <span className="metric-label">Total Buildings</span>
                </div>

                <div className="metric-value">09</div>

                <div className="metric-unit">energy monitored</div>

                <div className="building-mini-bars">
                  <i></i>
                  <i></i>
                  <i></i>
                  <i></i>
                  <i></i>
                  <i></i>
                  <i></i>
                </div>
              </div>

              <div className="metric-card consumer-card">
                <div className="metric-top">
                  <div className="metric-icon purple-icon">
                    <Leaf size={20} />
                  </div>

                  <span className="metric-label">Highest Consumer</span>
                </div>

                <div className="consumer-name">Academic Building</div>

                <div className="consumer-meta">
                  1,051,011.13 kWh
                  <br />
                  <span>809.22 t CO₂</span>
                </div>

                <ArrowUpRight className="consumer-arrow" size={20} />
              </div>
            </section>

            {/* =====================================================
                FIRST ANALYTICS ROW
            ===================================================== */}

            <section className="analytics-grid">
              <div className="panel energy-panel">
                <div className="panel-header">
                  <div>
                    <span className="panel-kicker">ENERGY</span>

                    <h3>Building-wise Energy Consumption</h3>

                    <p>
                      Total observed energy consumption across all monitored
                      buildings.
                    </p>
                  </div>

                  <button className="select-button">
                    Energy (kWh)
                    <ChevronDown size={14} />
                  </button>
                </div>

                <div className="chart-box">
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart
                      data={buildingEnergyData}
                      margin={{
                        top: 10,
                        right: 10,
                        left: 0,
                        bottom: 55,
                      }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#e7ece8"
                      />

                      <XAxis
                        dataKey="name"
                        angle={-25}
                        textAnchor="end"
                        interval={0}
                        height={70}
                        tick={{
                          fill: "#66736d",
                          fontSize: 11,
                        }}
                      />

                      <YAxis
                        tick={{
                          fill: "#66736d",
                          fontSize: 11,
                        }}
                        tickFormatter={(value) =>
                          `${(value / 1000000).toFixed(1)}M`
                        }
                      />

                      <Tooltip
                        cursor={{
                          fill: "rgba(65, 126, 101, 0.06)",
                        }}
                        formatter={(value) => [
                          `${Number(value).toLocaleString()} kWh`,
                          "Energy",
                        ]}
                      />

                      <Bar
                        dataKey="energy"
                        fill="#5b9c80"
                        radius={[6, 6, 0, 0]}
                        barSize={34}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="panel carbon-panel">
                <div className="panel-header">
                  <div>
                    <span className="panel-kicker">CARBON</span>

                    <h3>Building-wise CO₂ Emissions</h3>

                    <p>
                      Total observed carbon emissions across monitored
                      buildings.
                    </p>
                  </div>

                  <button className="select-button">
                    CO₂ Emissions
                    <ChevronDown size={14} />
                  </button>
                </div>

                <div className="chart-box">
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart
                      data={buildingEnergyData}
                      margin={{
                        top: 10,
                        right: 10,
                        left: 0,
                        bottom: 55,
                      }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#e7ece8"
                      />

                      <XAxis
                        dataKey="name"
                        angle={-25}
                        textAnchor="end"
                        interval={0}
                        height={70}
                        tick={{
                          fill: "#66736d",
                          fontSize: 11,
                        }}
                      />

                      <YAxis
                        tick={{
                          fill: "#66736d",
                          fontSize: 11,
                        }}
                        tickFormatter={(value) => `${value}`}
                      />

                      <Tooltip
                        cursor={{
                          fill: "rgba(210, 126, 126, 0.06)",
                        }}
                        formatter={(value) => [
                          `${Number(value).toFixed(2)} t`,
                          "CO₂",
                        ]}
                      />

                      <Bar
                        dataKey="co2"
                        fill="#e89487"
                        radius={[6, 6, 0, 0]}
                        barSize={34}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="panel ranking-panel">
                <div className="panel-header compact">
                  <div>
                    <span className="panel-kicker">PRIORITY INSIGHTS</span>

                    <h3>Top 3 Buildings by CO₂</h3>
                  </div>

                  <button className="view-all">View All</button>
                </div>

                <div className="ranking-list">
                  {topBuildings.map((building, index) => (
                    <div className="ranking-item" key={building.name}>
                      <div className="rank-number">{index + 1}</div>

                      <div className="rank-content">
                        <div className="rank-title">
                          <span>
                            {building.name}
                            {building.name === "Mess" && " Building"}
                          </span>

                          <strong>{building.co2.toFixed(2)} t</strong>
                        </div>

                        <div className="rank-bar">
                          <span
                            style={{
                              width: `${Math.max(
                                15,
                                (building.co2 / topBuildings[0].co2) * 100,
                              )}%`,
                            }}
                          ></span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* =====================================================
                MONTHLY / INSIGHT ROW
            ===================================================== */}

            <section className="bottom-grid">
              <div className="panel monthly-panel">
                <div className="panel-header">
                  <div>
                    <span className="panel-kicker">ACADEMIC BUILDING</span>

                    <h3>Monthly Energy & CO₂ Trend</h3>

                    <p>
                      Historical monthly pattern based on observed readings.
                    </p>
                  </div>

                  <div className="trend-legend">
                    <span>
                      <i className="legend-green"></i>
                      Energy
                    </span>

                    <span>
                      <i className="legend-pink"></i>
                      CO₂
                    </span>
                  </div>
                </div>

                <div className="chart-box">
                  {monthlyData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <AreaChart
                        data={monthlyData}
                        margin={{
                          top: 10,
                          right: 10,
                          left: 0,
                          bottom: 5,
                        }}
                      >
                        <defs>
                          <linearGradient
                            id="energyGradient"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0%"
                              stopColor="#5b9c80"
                              stopOpacity={0.25}
                            />

                            <stop
                              offset="100%"
                              stopColor="#5b9c80"
                              stopOpacity={0}
                            />
                          </linearGradient>
                        </defs>

                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="#e7ece8"
                        />

                        <XAxis
                          dataKey="label"
                          tick={{
                            fill: "#718078",
                            fontSize: 10,
                          }}
                          interval="preserveStartEnd"
                        />

                        <YAxis
                          tick={{
                            fill: "#718078",
                            fontSize: 10,
                          }}
                          tickFormatter={(value) =>
                            `${(value / 1000).toFixed(0)}k`
                          }
                        />

                        <Tooltip
                          formatter={(value, name) => {
                            if (name === "energy") {
                              return [
                                `${Number(value).toLocaleString()} kWh`,
                                "Energy",
                              ];
                            }

                            return [`${Number(value).toFixed(2)} t CO₂`, "CO₂"];
                          }}
                        />

                        <Area
                          type="monotone"
                          dataKey="energy"
                          stroke="#4d9275"
                          strokeWidth={2.5}
                          fill="url(#energyGradient)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="loading-state">Loading monthly data...</div>
                  )}
                </div>
              </div>

              <div className="panel insights-panel">
                <div className="panel-header compact">
                  <div>
                    <span className="panel-kicker">DATA INSIGHTS</span>

                    <h3>What the data tells us</h3>
                  </div>

                  <Sparkles size={19} />
                </div>

                <div className="insight-list">
                  <div className="insight-row">
                    <div className="insight-small-icon green">
                      <TrendingUp size={17} />
                    </div>

                    <div>
                      <strong>Academic is the top consumer</strong>

                      <p>
                        1.05M kWh observed consumption across the analysed
                        period.
                      </p>
                    </div>
                  </div>

                  <div className="insight-row">
                    <div className="insight-small-icon blue">
                      <Clock3 size={17} />
                    </div>

                    <div>
                      <strong>Weekday demand is higher</strong>

                      <p>
                        Average weekday consumption is higher than the observed
                        weekend level.
                      </p>
                    </div>
                  </div>

                  <div className="insight-row">
                    <div className="insight-small-icon peach">
                      <BarChart3 size={17} />
                    </div>

                    <div>
                      <strong>Monthly demand varies significantly</strong>

                      <p>
                        Seasonal and operational patterns are visible in the
                        historical data.
                      </p>
                    </div>
                  </div>
                </div>

                {monthlyPeak && (
                  <div className="peak-card">
                    <div className="peak-icon">
                      <Zap size={17} />
                    </div>

                    <div>
                      <span>Highest observed monthly energy</span>

                      <strong>
                        {monthlyPeak.label} ·{" "}
                        {Math.round(monthlyPeak.energy).toLocaleString()} kWh
                      </strong>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* =====================================================
                ENERGY RECOMMENDATIONS
            ===================================================== */}

            <section className="recommendations-section">
              <RecommendationPanel />
            </section>

            {/* =====================================================
                PROJECT NOTE
            ===================================================== */}

            <section className="scope-note">
              <div className="scope-icon">
                <Wind size={18} />
              </div>

              <div>
                <strong>Analytics scope</strong>

                <p>
                  Metrics are calculated from observed, non-missing readings in
                  the I-BLEND energy dataset. The dashboard currently represents
                  historical analytics for August 2013 to December 2017 and does
                  not represent live sensor data.
                </p>
              </div>
            </section>
          </>
        )}

        <footer className="footer">
          <span>Green Digital Twin Platform</span>

          <span>
            {isBDG2
              ? "BDG2 · Historical Analytics"
              : "I-BLEND / IIIT Delhi · Historical Analytics"}
          </span>
        </footer>
      </main>
    </div>
  );
}

export default App;
