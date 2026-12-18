"use client";

import { Wrench } from "lucide-react";
import { MonthlySpendChart } from "@/components/common/monthly-spend-chart";
import { MaintenanceMonthlyChartSkeleton } from "@/components/skeletons";

export function MaintenanceMonthlyChart(props) {
  return (
    <MonthlySpendChart
      {...props}
      title="Monthly Maintenance Cost"
      emptyTitle="No maintenance expenses logged"
      emptyDescription="Logged service records will populate your monthly trend here."
      emptyIcon={<Wrench className="h-7 w-7 text-muted-foreground/40 mb-2" />}
      barClassName="bg-sky-500/85 group-hover:bg-sky-500 dark:bg-sky-400/85 dark:group-hover:bg-sky-400"
      accentClassName="text-sky-500"
      skeleton={<MaintenanceMonthlyChartSkeleton />}
    />
  );
}
