"use client";

import { useState } from "react";
import get from "lodash/get";
import {
  useDashboardStats,
  useDashboardRecentActivity,
  useDashboardUpcomingReminders,
  useDashboardMonthlyComparison,
} from "@/hooks/use-dashboard-query";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { DashboardKpiCards } from "@/components/dashboard/dashboard-kpi-cards";
import { DashboardCharts } from "@/components/dashboard/dashboard-charts";
import { MonthlyComparisonCard } from "@/components/dashboard/monthly-comparison-card";
import { RecentActivityCard } from "@/components/dashboard/recent-activity-card";
import { DashboardRemindersCard } from "@/components/dashboard/dashboard-reminders-card";
import { LiveFuelGauge } from "@/components/fuel/live-fuel-gauge";
import { useDefaultVehicle } from "@/hooks/use-vehicles-query";

export default function DashboardPage() {
  const { defaultVehicleId, isLoading: isDefaultVehicleLoading } = useDefaultVehicle();
  const [monthlyPagination, setMonthlyPagination] = useState({ vehicleId: null, page: 1 });
  const monthlyPage = monthlyPagination.vehicleId === defaultVehicleId ? monthlyPagination.page : 1;
  const setMonthlyPage = (page) => setMonthlyPagination({ vehicleId: defaultVehicleId, page });

  const { data: statsData, isLoading: isStatsLoading } = useDashboardStats(defaultVehicleId);
  const {
    data: monthlyComparison,
    isLoading: isMonthlyLoading,
    isFetching: isMonthlyFetching,
  } = useDashboardMonthlyComparison({ vehicleId: defaultVehicleId, page: monthlyPage, limit: 6 });
  const { data: recentActivity = [], isLoading: isActivityLoading } = useDashboardRecentActivity(defaultVehicleId);
  const { data: upcomingServices = [], isLoading: isRemindersLoading } = useDashboardUpcomingReminders(defaultVehicleId);

  const waitingForVehicleId = !defaultVehicleId && isDefaultVehicleLoading;
  const statsLoading = waitingForVehicleId || isStatsLoading;
  const monthlyLoading = waitingForVehicleId || isMonthlyLoading;
  const activityLoading = waitingForVehicleId || isActivityLoading;
  const remindersLoading = waitingForVehicleId || isRemindersLoading;

  const expenses = get(statsData, "expenses");
  const vehiclesCount = get(statsData, "vehicles");

  return (
    <div className="mx-auto max-w-7xl space-y-5 sm:space-y-8 pb-8 sm:pb-12">
      {/* Header Banner */}
      <DashboardHeader />

      {/* Summary KPI Cards */}
      <DashboardKpiCards expenses={expenses} vehicles={vehiclesCount} isLoading={statsLoading} />

      {/* Live Fuel Gauge */}
      <LiveFuelGauge
        gauge={get(upcomingServices, "fuel")}
        isLoading={remindersLoading}
        compactOnMobile
      />

      {/* Expense Distribution Charts */}
      <DashboardCharts expenses={expenses} isLoading={statsLoading} />

      {/* Monthly Fuel & Maintenance Comparison Bar Chart */}
      <MonthlyComparisonCard
        data={monthlyComparison}
        isLoading={monthlyLoading}
        isFetching={isMonthlyFetching}
        onPageChange={setMonthlyPage}
      />

      {/* Grid Layout for Reminders & Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <DashboardRemindersCard upcomingServices={upcomingServices} isLoading={remindersLoading} />
        <RecentActivityCard activityList={recentActivity} isLoading={activityLoading} />
      </div>
    </div>
  );
}
