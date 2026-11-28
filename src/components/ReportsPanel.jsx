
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
  const lines = text.trim().split(/\r?\n/);
  const headers = lines[0].split(",").map((v) => v.trim());

  return lines.slice(1).filter(Boolean).map((line) => {
    const values = line.split(",");
    return Object.fromEntries(
      headers.map((header, index) => [header, values[index]?.trim()])
    );
  });
}

function downloadCSV(filename, headers, rows) {
  const escapeCell = (value) => {
    const text = String(value ?? "");
    return `"${text.replace(/"/g, '""')}"`;
  };

  const csv = [
    headers.map(escapeCell).join(","),
    ...rows.map((row) => row.map(escapeCell).join(",")),
  ].join("\n");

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
  URL.revokeObjectURL(url);
}

export default function ReportsPanel() {
  const [rawRows, setRawRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/data/monthly_building_energy.csv")
      .then((response) => {
        if (!response.ok) throw new Error("Monthly building energy CSV was not found.");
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

        setRawRows(parsed);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const report = useMemo(() => {
    const buildingMap = {};
    const monthlyMap = {};

    rawRows.forEach(({ month, building, energy }) => {
      const factor = FACTORS[financialYear(month)];
      if (!factor) return;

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

    const months = Object.values(monthlyMap).sort((a, b) =>
      a.month.localeCompare(b.month)
    );

    return {
      buildings,
      months,
      totalEnergy: buildings.reduce((sum, item) => sum + item.energy, 0),
      totalCO2: buildings.reduce((sum, item) => sum + item.co2, 0),
    };
  }, [rawRows]);

  const exportBuildings = () => {
    downloadCSV(
      "green_digital_twin_building_report.csv",
      ["Building", "Energy (kWh)", "Estimated CO2 (kg)", "Estimated CO2 (tonnes)"],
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
      ["Month", "Energy (kWh)", "Estimated CO2 (kg)", "Estimated CO2 (tonnes)"],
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
      ["Report Type", "Period / Building", "Energy (kWh)", "Estimated CO2 (kg)", "Estimated CO2 (tonnes)"],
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

  if (loading) return <div className="reports-state">Preparing report data...</div>;

  if (error) {
    return (
      <div className="reports-state reports-error">
        <AlertCircle size={20} />
        {error}
        <p>Check public/data/monthly_building_energy.csv.</p>
      </div>
    );
  }

  return (
    <section className="reports-page">
      <div className="reports-heading">
        <div>
          <span className="reports-eyebrow">PROJECT DATA OUTPUT</span>
          <h2>Reports & Export</h2>
          <p>Generate downloadable summaries from the analysed building energy dataset.</p>
        </div>
        <div className="reports-heading-icon"><FileText size={25} /></div>
      </div>

      <div className="reports-overview">
        <div>
          <span><Zap size={17} /> Total energy analysed</span>
          <strong>{report.totalEnergy.toLocaleString("en-IN", { maximumFractionDigits: 2 })} kWh</strong>
        </div>
        <div>
          <span><Leaf size={17} /> Estimated CO₂</span>
          <strong>{(report.totalCO2 / 1000).toLocaleString("en-IN", { maximumFractionDigits: 2 })} tonnes</strong>
        </div>
        <div>
          <span><Table2 size={17} /> Buildings included</span>
          <strong>{report.buildings.length}</strong>
        </div>
        <div>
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
          <div className="report-card-icon"><Building2Icon /></div>
          <h3>Building-wise Report</h3>
          <p>Energy consumption and estimated carbon emissions for each building.</p>
          <button onClick={exportBuildings}>
            <Download size={16} /> Download CSV
          </button>
        </article>

        <article className="report-card">
          <div className="report-card-icon"><CalendarDays size={23} /></div>
          <h3>Monthly Report</h3>
          <p>Month-by-month campus energy consumption and estimated CO₂ emissions.</p>
          <button onClick={exportMonthly}>
            <Download size={16} /> Download CSV
          </button>
        </article>

        <article className="report-card">
          <div className="report-card-icon"><FileText size={23} /></div>
          <h3>Complete Data Report</h3>
          <p>Combined building-wise and monthly summaries in one spreadsheet.</p>
          <button onClick={exportCombined}>
            <Download size={16} /> Download CSV
          </button>
        </article>
      </div>

      <div className="reports-preview">
        <div className="reports-section-title">
          <h3>Building report preview</h3>
          <p>Top buildings by recorded energy consumption</p>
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
                  <td>{item.energy.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</td>
                  <td>{(item.co2 / 1000).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <p className="reports-note">
        Carbon estimates use the applicable annual CEA grid emission factor.
        Reports are generated from the available monthly building energy data.
        Missing readings are not imputed.
      </p>
    </section>
  );
}

function Building2Icon() {
  return <Table2 size={23} />;
}
