
import { buildingEnergyData } from "./dashboardData";

const formatNumber = (value) =>
  Number(value).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });

export function generateRecommendations() {
  if (!buildingEnergyData?.length) return [];

  const byEnergy = [...buildingEnergyData].sort(
    (a, b) => b.energy - a.energy
  );

  const byCO2 = [...buildingEnergyData].sort(
    (a, b) => b.co2 - a.co2
  );

  const totalEnergy = buildingEnergyData.reduce(
    (sum, b) => sum + b.energy, 0
  );

  const totalCO2 = buildingEnergyData.reduce(
    (sum, b) => sum + b.co2, 0
  );

  const topThree = byEnergy.slice(0, 3);

  const topThreeShare =
    topThree.reduce((sum, b) => sum + b.energy, 0)
    / totalEnergy * 100;

  return [
    {
      id: "highest-energy",
      type: "priority",
      title: `${byEnergy[0].name} has the highest energy use`,
      detail: `${formatNumber(byEnergy[0].energy)} kWh observed. Prioritise an operational review of this building's major loads and usage schedules.`,
      metric: `${(byEnergy[0].energy / totalEnergy * 100).toFixed(1)}% of campus energy`
    },
    {
      id: "highest-carbon",
      type: "carbon",
      title: `${byCO2[0].name} is the largest carbon contributor`,
      detail: `${formatNumber(byCO2[0].co2)} tonnes CO2 estimated. Review electricity demand and identify efficiency opportunities.`,
      metric: `${(byCO2[0].co2 / totalCO2 * 100).toFixed(1)}% of campus CO2`
    },
    {
      id: "concentration",
      type: "analysis",
      title: "Prioritise the three largest energy consumers",
      detail: `${topThree.map(b => b.name).join(", ")} together account for ${topThreeShare.toFixed(1)}% of observed campus energy.`,
      metric: `${topThreeShare.toFixed(1)}% combined share`
    },
    {
      id: "weekday",
      type: "schedule",
      title: "Review weekday operating schedules",
      detail: "Academic Building average power was 30.56 kW on weekdays versus 20.84 kW on weekends. Review HVAC, lighting and equipment schedules.",
      metric: "Weekday demand approximately 46.6% higher"
    },
    {
      id: "peak-hour",
      type: "schedule",
      title: "Review late-morning demand",
      detail: "Academic Building average power peaked around 11:00 at approximately 39.62 kW. Review simultaneous equipment and cooling loads.",
      metric: "11:00 average peak: 39.62 kW"
    }
  ];
}
