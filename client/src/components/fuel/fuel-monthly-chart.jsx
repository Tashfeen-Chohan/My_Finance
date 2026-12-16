"use client";

import { Fuel } from "lucide-react";
import { MonthlySpendChart } from "@/components/common/monthly-spend-chart";
import { FuelMonthlyChartSkeleton } from "@/components/skeletons";

export function FuelMonthlyChart(props) {
  return (
    <MonthlySpendChart
      {...props}
      title="Monthly Fuel Cost"
      emptyTitle="No fuel expenses logged"
      emptyDescription="Logged fuel refills will populate your monthly trend here."
      emptyIcon={<Fuel className="h-7 w-7 text-muted-foreground/40 mb-2" />}
      barClassName="bg-teal-500 group-hover:bg-teal-400"
      accentClassName="text-teal-500"
      skeleton={<FuelMonthlyChartSkeleton />}
    />
  );
}
