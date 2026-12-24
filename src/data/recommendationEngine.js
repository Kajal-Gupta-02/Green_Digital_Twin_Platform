
import { buildingEnergyData } from "./dashboardData";

const formatNumber = (value) =>
  Number(value).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });

export function generateRecommendations() {
  if (!Array.isArray(buildingEnergyData)) return [];

  // Remove records containing invalid or negative values
  const validData = buildingEnergyData.filter(
    (building) =>
      building &&
      typeof building.name === "string" &&
      Number.isFinite(Number(building.energy)) &&
      Number.isFinite(Number(building.co2)) &&
      Number(building.energy) >= 0 &&
      Number(building.co2) >= 0
  );

  if (!validData.length) return [];

  const byEnergy = [...validData].sort(
    (a, b) => b.energy - a.energy
  );

  const byCO2 = [...validData].sort(
    (a, b) => b.co2 - a.co2
  );

  const totalEnergy = validData.reduce(
    (sum, b) => sum + b.energy,
    0
  );

  const totalCO2 = validData.reduce(
    (sum, b) => sum + b.co2,
    0
  );

  const recommendations = [];

  // Highest energy consumer
  if (totalEnergy > 0) {
    const highestEnergy = byEnergy[0];

    recommendations.push({
      id: "highest-energy",
      type: "priority",
      title: `${highestEnergy.name} has the highest energy use`,
      detail: `${formatNumber(highestEnergy.energy)} kWh observed. Prioritise an operational review of this building's major loads and usage schedules.`,
      metric: `${(
        (highestEnergy.energy / totalEnergy) * 100
      ).toFixed(1)}% of campus energy`,
    });

    // Top three energy consumers
    const topThree = byEnergy.slice(0, 3);

    const topThreeShare =
      (topThree.reduce(
        (sum, b) => sum + b.energy,
        0
      ) /
        totalEnergy) *
      100;

    recommendations.push({
      id: "concentration",
      type: "analysis",
      title: "Prioritise the three largest energy consumers",
      detail: `${topThree.map((b) => b.name).join(", ")} together account for ${topThreeShare.toFixed(1)}% of observed campus energy.`,
      metric: `${topThreeShare.toFixed(1)}% combined share`,
    });
  }

  // Highest carbon contributor
  if (totalCO2 > 0) {
    const highestCO2 = byCO2[0];

    recommendations.splice(1, 0, {
      id: "highest-carbon",
      type: "carbon",
      title: `${highestCO2.name} is the largest carbon contributor`,
      detail: `${formatNumber(highestCO2.co2)} tonnes CO2 estimated. Review electricity demand and identify efficiency opportunities.`,
      metric: `${(
        (highestCO2.co2 / totalCO2) * 100
      ).toFixed(1)}% of campus CO2`,
    });
  }

  // Verified historical weekday/weekend analysis
  recommendations.push({
    id: "weekday",
    type: "schedule",
    title: "Review weekday operating schedules",
    detail:
      "Academic Building average power was 30.56 kW on weekdays versus 20.84 kW on weekends. Review HVAC, lighting and equipment schedules.",
    metric: "Weekday demand approximately 46.6% higher",
  });

  // Verified historical hourly analysis
  recommendations.push({
    id: "peak-hour",
    type: "schedule",
    title: "Review late-morning demand",
    detail:
      "Academic Building average power peaked around 11:00 at approximately 39.62 kW. Review simultaneous equipment and cooling loads.",
    metric: "11:00 average peak: 39.62 kW",
  });

  return recommendations;
}
