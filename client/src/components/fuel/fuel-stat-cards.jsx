"use client";

import { KpiStatCards } from "@/components/common/kpi-stat-cards";
import { Fuel, Wallet, Gauge, TrendingUp } from "lucide-react";
import { FuelStatCardsSkeleton } from "@/components/skeletons";

export function FuelStatCards({ stats, isLoading = false }) {
  if (isLoading) {
    return <FuelStatCardsSkeleton count={4} />;
  }

  if (!stats) {
    return null;
  }

  const {
    totalCost,
    totalVolume,
    refillCount,
    avgEconomy,
    fullTankCyclesCount,
    costPerKm,
  } = stats;

  const cards = [
    {
      id: "fuel-total-cost",
      label: "Total Fuel Cost",
      value: `PKR ${totalCost.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
      sublabel: `Across ${refillCount} ${refillCount === 1 ? "refill" : "refills"}`,
      icon: <Wallet className="h-4 w-4" />,
      iconBg: "bg-primary/10 text-primary",
    },
    {
      id: "fuel-total-volume",
      label: "Total Volume",
      value: `${totalVolume.toFixed(2)} L`,
      sublabel: "Total fuel pumped",
      icon: <Fuel className="h-4 w-4" />,
      iconBg: "bg-teal-500/10 text-teal-600 dark:text-teal-400",
    },
    {
      id: "fuel-avg-economy",
      label: "Avg. Mileage",
      value: avgEconomy > 0 ? `${avgEconomy} km/L` : "N/A",
      sublabel: fullTankCyclesCount > 0 ? `${fullTankCyclesCount} full-tank cycles` : "Needs full tank",
      icon: <Gauge className="h-4 w-4" />,
      iconBg: "bg-secondary text-foreground",
    },
    {
      id: "fuel-cost-per-km",
      label: "Cost per Kilometer",
      value: costPerKm > 0 ? `PKR ${costPerKm}/km` : "N/A",
      sublabel: "Running fuel rate",
      icon: <TrendingUp className="h-4 w-4" />,
      iconBg: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    },
  ];

  return <KpiStatCards cards={cards} isLoading={isLoading} />;
}
