# Green Digital Twin Platform for Smart Building Energy Optimization using AI and Data Analytics

## 1. Project Overview

The Green Digital Twin Platform is a data-driven application designed to analyze building energy consumption, estimate associated carbon emissions, forecast future energy demand, and generate actionable energy-efficiency recommendations.

The platform combines Artificial Intelligence (AI), Data Analytics (DA), Digital Twin concepts, and Green Computing principles to support sustainable building energy management.

The current implementation uses historical building energy data from IIIT Delhi and provides an interactive web dashboard for exploring energy patterns and analytical insights.

## 2. Objectives

- Analyze historical energy consumption across multiple buildings.
- Identify energy usage patterns and consumption trends.
- Estimate carbon emissions using applicable emission factors.
- Forecast building energy demand using machine learning.
- Generate data-driven recommendations for energy optimization.
- Present analytical results through an interactive dashboard.
- Establish a foundation for future weather integration and independent model validation.

## 3. Technology Stack

**Frontend**
- React.js
- Vite
- JavaScript
- Recharts
- Lucide React
- CSS

**Data Analytics and Machine Learning**
- Python
- Pandas
- NumPy
- Scikit-learn
- Matplotlib
- Random Forest Regression

**Development Tools**
- Visual Studio Code
- Git and GitHub
- Node.js and npm

## 4. Dataset

### Primary Dataset: I-BLEND (IIIT Delhi)

The project uses the Energy Dataset of IIIT Delhi (I-BLEND), containing minute-level electricity consumption readings collected from nine buildings.

Buildings included:
- Academic
- Boys Hostel Main
- Boys Hostel Backup
- Girls Hostel Main
- Girls Hostel Backup
- Facilities
- Lecture
- Library
- Mess

**Dataset period:** 10 August 2013 – 31 December 2017.

**Dataset source:** Springer Nature Figshare – Energy Dataset of IIIT Delhi.

The original dataset is not included in this repository because of its large size. Users must obtain the dataset separately and place `all_buildings_power.csv` in `data/raw/`, or provide its location using the Python scripts' `--input` argument.

## 5. Implemented Modules

### 5.1 Exploratory Data Analysis (EDA)
- Dataset inspection and statistical analysis.
- Missing-value analysis.
- Building-wise energy consumption analysis.
- Monthly, daily, and hourly usage patterns.
- Visualization of energy consumption trends.

### 5.2 Carbon Emission Analysis
- Building-wise energy calculation.
- Carbon emission estimation using Central Electricity Authority (CEA) grid emission factors.
- Financial-year-based emission factor application.
- Monthly carbon analysis.
- Building-level carbon comparison.

### 5.3 Energy Forecasting
- Hourly energy aggregation.
- Lag-based and rolling statistical features.
- Random Forest Regression model.
- Chronological training and testing.
- Evaluation using Mean Absolute Error (MAE) and R² score.
- Recursive seven-day historical forecast demonstration.

**Recorded evaluation:** MAE = 2,027.79 W; R² = 0.9392.

The forecast demonstrates model performance using the historical dataset. It is not a live or current energy forecast.

### 5.4 Interactive Dashboard

The React dashboard provides:
- Overall energy consumption overview.
- Energy Analytics.
- Building Explorer.
- Energy Forecast.
- Carbon Insights.
- Data-driven Recommendations.
- Reports and CSV downloads.
- Notification Center.

### 5.5 Monthly Building Energy Analysis
Monthly energy consumption is aggregated for individual buildings to support comparisons and trend analysis.

## 6. Repository Structure

```text
dashboard/
├── analysis/
│   ├── carbon.py
│   ├── carbon_visualization.py
│   ├── eda.py
│   ├── forecast.py
│   └── generate_monthly_building_energy.py
├── data/
│   └── raw/                 # Local dataset; excluded from Git
├── public/
│   └── data/                # Processed CSV files used by dashboard
├── src/
│   ├── components/
│   ├── App.jsx
│   ├── App.css
│   └── dashboardData.js
├── .gitignore
├── eslint.config.js
├── index.html
├── package.json
├── package-lock.json
└── vite.config.js
```

## 7. Installation and Execution

### Frontend Setup

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open the local URL displayed in the terminal.

### Python Setup

Install the required libraries:

```bash
py -m pip install pandas numpy matplotlib scikit-learn
```

Place the original dataset at:

```text
data/raw/all_buildings_power.csv
```

Alternatively, pass the dataset path through the relevant script's `--input` argument.

### Run Analysis Scripts

```bash
py analysis/eda.py
py analysis/carbon.py
py analysis/carbon_visualization.py
py analysis/forecast.py
py analysis/generate_monthly_building_energy.py
```

The scripts use project-relative default paths. If the raw dataset is stored elsewhere, provide its path through `--input`.

## 8. Methodology

The project follows a data analytics workflow:

1. Collect historical building energy data.
2. Inspect and preprocess the dataset.
3. Analyze consumption patterns and missing readings.
4. Calculate energy consumption and estimate carbon emissions.
5. Engineer temporal and lag-based features.
6. Train and evaluate the forecasting model using chronological data splitting.
7. Generate analytical outputs and recommendations.
8. Display results through the interactive dashboard.

For minute-level power readings, energy is calculated using:

**Energy (kWh) = Power (W) / 60,000**

Carbon emissions are estimated using the applicable grid emission factor:

**CO₂ (kg) = Energy (kWh) × Emission Factor (kg CO₂/kWh)**

## 9. Future Scope

The following extensions are planned:

- Integration of historical weather data, including temperature, humidity, precipitation, and solar radiation.
- Weather-informed energy forecasting and comparison with the energy-only baseline.
- Independent model validation using the Building Data Genome Project 2 (BDG2).
- Further improvements to recommendations and forecasting.
- Potential integration with live building sensors and IoT infrastructure.

These extensions are planned work and are not part of the current implemented version.

## 10. Limitations

- The current platform uses historical energy consumption data.
- Live IoT sensor integration is not implemented.
- The platform does not automatically control building equipment.
- Carbon estimates depend on the selected emission factors and available readings.
- Forecast results are based on the historical dataset and its time period.

## 11. Project Status

**Implemented:** I-BLEND dataset analysis, energy analytics, carbon emission estimation, Random Forest forecasting, monthly building energy analysis, and interactive React dashboard.

**Planned:** Weather-data integration, BDG2-based independent validation, and further model improvements.

---

**Project:** Green Digital Twin Platform for Smart Building Energy Optimization using AI and Data Analytics

**Institution:** Noida International University

**School:** School of Engineering and Technology