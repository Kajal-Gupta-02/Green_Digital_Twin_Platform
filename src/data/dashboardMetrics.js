import { buildingEnergyData } from "./dashboardData";

export const dashboardMetrics = buildingEnergyData.reduce(
  (totals, building) => ({
    totalEnergy: totals.totalEnergy + building.energy,
    totalCO2: totals.totalCO2 + building.co2,
    buildingCount: totals.buildingCount + 1,
  }),
  {
    totalEnergy: 0,
    totalCO2: 0,
    buildingCount: 0,
  }
);

export const highestEnergyBuilding = [...buildingEnergyData]
  .sort((a, b) => b.energy - a.energy)[0];

export const highestCarbonBuilding = [...buildingEnergyData]
  .sort((a, b) => b.co2 - a.co2)[0];

export const topEnergyBuildings = [...buildingEnergyData]
  .sort((a, b) => b.energy - a.energy)
  .slice(0, 3);

export const topCarbonBuildings = [...buildingEnergyData]
  .sort((a, b) => b.co2 - a.co2)
  .slice(0, 3);
