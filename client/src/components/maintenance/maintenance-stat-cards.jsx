"use client";

import { KpiStatCards } from "@/components/common/kpi-stat-cards";
import { MaintenanceStatCardsSkeleton } from "@/components/skeletons";
import { Wrench, Droplet, Wallet, TrendingUp } from "lucide-react";

export function MaintenanceStatCards({ stats, isLoading = false }) {
  if (isLoading) {
    return <MaintenanceStatCardsSkeleton count={4} />;
  }

  if (!stats) {
    return null;
  }

  const { totalCost, totalCount, oilChangesCount, servicesCount, costPerKm } = stats;

  const cards = [
    {
      id: "maint-total-cost",
      label: "Total Expense",
      value: `PKR ${totalCost.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`,
      sublabel: `Across ${totalCount} ${totalCount === 1 ? "log" : "logs"}`,
      icon: <Wallet className="h-4 w-4" />,
      iconBg: "bg-primary/10 text-primary",
    },
    {
      id: "maint-services",
      label: "Services",
      value: `${servicesCount}`,
      sublabel: "Workshop jobs",
      icon: <Wrench className="h-4 w-4" />,
      iconBg: "bg-secondary text-foreground",
    },
    {
      id: "maint-oil-changes",
      label: "Oil Changes",
      value: `${oilChangesCount}`,
      sublabel: "Logged oil services",
      icon: <Droplet className="h-4 w-4" />,
      iconBg: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
    },
    {
      id: "maint-cost-per-km",
      label: "Cost per Kilometer",
      value: costPerKm > 0 ? `PKR ${costPerKm}/km` : "N/A",
      sublabel: "Running upkeep rate",
      icon: <TrendingUp className="h-4 w-4" />,
      iconBg: "bg-teal-500/10 text-teal-600 dark:text-teal-400",
    },
  ];

  return <KpiStatCards cards={cards} isLoading={isLoading} />;
}
