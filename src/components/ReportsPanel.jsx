
import { useEffect, useMemo, useState } from "react";
import {
  FileText,
  Download,
  Table2,
  CalendarDays,
  Leaf,
  Zap,
  AlertCircle,
} from "lucide-react";
import "./ReportsPanel.css";

const FACTORS = {
  "2013-14": 0.774,
  "2014-15": 0.779,
  "2015-16": 0.774,
  "2016-17": 0.770,
  "2017-18": 0.754,
};

function financialYear(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  const start = monthNumber >= 4 ? year : year - 1;
  return `${start}-${String(start + 1).slice(-2)}`;
}

function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let insideQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && insideQuotes && next === '"') {
      cell += '"';
      i++;
    } else if (char === '"') {
      insideQuotes = !insideQuotes;
    } else if (char === "," && !insideQuotes) {
      row.push(cell.trim());
      cell = "";
    } else if ((char === "\n" || char === "\r") && !insideQuotes) {
      if (char === "\r" && next === "\n") i++;

      row.push(cell.trim());

      if (row.some((value) => value !== "")) {
        rows.push(row);
      }

      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  if (insideQuotes) {
    throw new Error("Invalid CSV: unclosed quotation mark.");
  }

  if (cell !== "" || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }

  if (!rows.length) return [];

  const headers = rows[0];

  return rows.slice(1).map((values) =>
    Object.fromEntries(
      headers.map((header, index) => [
        header,
        values[index] ?? "",
      ])
    )
  );
}

function downloadCSV(filename, headers, rows) {
  const escapeCell = (value) => {
    const text = String(value ?? "");
    return `"${text.replace(/"/g, '""')}"`;
  };

  const csv = [
    headers.map(escapeCell).join(","),
    ...rows.map((row) => row.map(escapeCell).join(",")),
  ].join("\r\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const formatNumber = (value, digits = 2) =>
  Number(value).toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  });

export default function ReportsPanel() {
  const [rawRows, setRawRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadReportData() {
      try {
        const response = await fetch(
          "/data/monthly_building_energy.csv",
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error(
            "Monthly building energy CSV was not found."
          );
        }

        const text = await response.text();
        const parsed = parseCSV(text);

        const requiredColumns = [
          "month",
          "building",
          "energy_kwh",
        ];

        if (
          !parsed.length ||
          !requiredColumns.every((column) =>
            Object.prototype.hasOwnProperty.call(
              parsed[0],
              column
            )
          )
        ) {
          throw new Error(
            "The monthly CSV is empty or has an invalid format."
          );
        }

        const validRows = parsed
          .map((row) => ({
            month: row.month,
            building: row.building,
            energy: Number(row.energy_kwh),
          }))
          .filter(
            (row) =>
              /^\d{4}-(0[1-9]|1[0-2])$/.test(row.month) &&
              row.building &&
              Number.isFinite(row.energy) &&
              row.energy >= 0
          );

        setRawRows(validRows);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message || "Unable to load report data.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadReportData();

    return () => controller.abort();
  }, []);

  const report = useMemo(() => {
    const buildingMap = {};
    const monthlyMap = {};

    rawRows.forEach(({ month, building, energy }) => {
      const factor = FACTORS[financialYear(month)];

      if (factor === undefined) return;

      const co2 = energy * factor;

      if (!buildingMap[building]) {
        buildingMap[building] = {
          building,
          energy: 0,
          co2: 0,
        };
      }

      if (!monthlyMap[month]) {
        monthlyMap[month] = {
          month,
          energy: 0,
          co2: 0,
        };
      }

      buildingMap[building].energy += energy;
      buildingMap[building].co2 += co2;

      monthlyMap[month].energy += energy;
      monthlyMap[month].co2 += co2;
    });

    const buildings = Object.values(buildingMap).sort(
      (a, b) => b.energy - a.energy
    );

    const months = Object.values(monthlyMap).sort(
      (a, b) => a.month.localeCompare(b.month)
    );

    return {
      buildings,
      months,
      totalEnergy: buildings.reduce(
        (sum, item) => sum + item.energy,
        0
      ),
      totalCO2: buildings.reduce(
        (sum, item) => sum + item.co2,
        0
      ),
    };
  }, [rawRows]);

  const exportBuildings = () => {
    downloadCSV(
      "green_digital_twin_building_report.csv",
      [
        "Building",
        "Energy (kWh)",
        "Estimated CO2 (kg)",
        "Estimated CO2 (tonnes)",
      ],
      report.buildings.map((item) => [
        item.building,
        item.energy.toFixed(2),
        item.co2.toFixed(2),
        (item.co2 / 1000).toFixed(3),
      ])
    );
  };

  const exportMonthly = () => {
    downloadCSV(
      "green_digital_twin_monthly_report.csv",
      [
        "Month",
        "Energy (kWh)",
        "Estimated CO2 (kg)",
        "Estimated CO2 (tonnes)",
      ],
      report.months.map((item) => [
        item.month,
        item.energy.toFixed(2),
        item.co2.toFixed(2),
        (item.co2 / 1000).toFixed(3),
      ])
    );
  };

  const exportCombined = () => {
    downloadCSV(
      "green_digital_twin_complete_report.csv",
      [
        "Report Type",
        "Period / Building",
        "Energy (kWh)",
        "Estimated CO2 (kg)",
        "Estimated CO2 (tonnes)",
      ],
      [
        ...report.buildings.map((item) => [
          "Building Summary",
          item.building,
          item.energy.toFixed(2),
          item.co2.toFixed(2),
          (item.co2 / 1000).toFixed(3),
        ]),
        ...report.months.map((item) => [
          "Monthly Summary",
          item.month,
          item.energy.toFixed(2),
          item.co2.toFixed(2),
          (item.co2 / 1000).toFixed(3),
        ]),
      ]
    );
  };

  if (loading) {
    return (
      <div className="reports-state">
        Preparing report data...
      </div>
    );
  }

  if (error) {
    return (
      <div className="reports-state reports-error">
        <AlertCircle size={20} />
        {error}
        <p>Check public/data/monthly_building_energy.csv.</p>
      </div>
    );
  }

  if (!report.buildings.length || !report.months.length) {
    return (
      <div className="reports-state">
        <AlertCircle size={20} />
        No valid report data is available for the supported
        financial years.
      </div>
    );
  }

  return (
    <section className="reports-page">

      <div className="reports-heading">
        <div className="reports-hero-content">
          <span className="reports-eyebrow">
            PROJECT DATA OUTPUT
          </span>

          <h2>Reports & Export</h2>

          <p>
            Generate downloadable summaries from the analysed
            building energy dataset.
          </p>
        </div>

        <div className="reports-heading-icon">
          <FileText size={25} />
        </div>

        <div className="reports-hero-decoration">
          <div className="reports-hero-orbit">
            <div className="reports-orbit-dot" />
          </div>

          <div className="reports-hero-bars">
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
      </div>

      <div className="reports-overview">

        <div className="reports-stat-card">
          <span><Zap size={17} /> Total energy analysed</span>
          <strong>
            {formatNumber(report.totalEnergy)} kWh
          </strong>
        </div>

        <div className="reports-stat-card">
          <span><Leaf size={17} /> Estimated CO₂</span>
          <strong>
            {formatNumber(report.totalCO2 / 1000)} tonnes
          </strong>
        </div>

        <div className="reports-stat-card">
          <span><Table2 size={17} /> Buildings included</span>
          <strong>{report.buildings.length}</strong>
        </div>

        <div className="reports-stat-card">
          <span><CalendarDays size={17} /> Monthly records</span>
          <strong>{report.months.length}</strong>
        </div>

      </div>

      <div className="reports-section-title">
        <h3>Available reports</h3>
        <p>Choose a report to download as a CSV file.</p>
      </div>

      <div className="reports-card-grid">

        <article className="report-card">
          <div className="report-card-icon">
            <Table2 size={23} />
          </div>

          <h3>Building-wise Report</h3>

          <p>
            Energy consumption and estimated carbon emissions
            for each building.
          </p>

          <button onClick={exportBuildings}>
            <Download size={16} /> Download CSV
          </button>
        </article>

        <article className="report-card">
          <div className="report-card-icon">
            <CalendarDays size={23} />
          </div>

          <h3>Monthly Report</h3>

          <p>
            Month-by-month campus energy consumption and
            estimated CO₂ emissions.
          </p>

          <button onClick={exportMonthly}>
            <Download size={16} /> Download CSV
          </button>
        </article>

        <article className="report-card">
          <div className="report-card-icon">
            <FileText size={23} />
          </div>

          <h3>Complete Data Report</h3>

          <p>
            Combined building-wise and monthly summaries in
            one spreadsheet.
          </p>

          <button onClick={exportCombined}>
            <Download size={16} /> Download CSV
          </button>
        </article>

      </div>

      <div className="reports-preview">

        <div className="reports-section-title">
          <h3>Building report preview</h3>
          <p>
            Top buildings by recorded energy consumption
          </p>
        </div>

        <div className="reports-table-wrap">
          <table className="reports-table">
            <thead>
              <tr>
                <th>Building</th>
                <th>Energy (kWh)</th>
                <th>CO₂ (tonnes)</th>
              </tr>
            </thead>

            <tbody>
              {report.buildings.slice(0, 5).map((item) => (
                <tr key={item.building}>
                  <td>{item.building}</td>
                  <td>{formatNumber(item.energy)}</td>
                  <td>{formatNumber(item.co2 / 1000)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

      </div>

      <p className="reports-note">
        Carbon estimates use the applicable CEA financial-year
        grid emission factor. Reports are generated from the
        available monthly building energy data. Missing readings
        are not imputed.
      </p>

    </section>
  );
}
