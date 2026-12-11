"use client";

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
import { FuelReminderCard } from "@/components/fuel/fuel-reminder-card";
import { useDefaultVehicle } from "@/hooks/use-vehicles-query";
import { DEFAULT_PREFERENCES } from "@/constants/preferences";

export default function DashboardPage() {
  const { defaultVehicle, defaultVehicleId, isLoading: isDefaultVehicleLoading } = useDefaultVehicle();

  const { data: statsData, isLoading: isStatsLoading } = useDashboardStats(defaultVehicleId);
  const { data: monthlyComparison = [], isLoading: isMonthlyLoading } = useDashboardMonthlyComparison(defaultVehicleId);
  const { data: recentActivity = [], isLoading: isActivityLoading } = useDashboardRecentActivity(defaultVehicleId);
  const { data: upcomingServices = [], isLoading: isRemindersLoading } = useDashboardUpcomingReminders(defaultVehicleId);

  const waitingForVehicleId = !defaultVehicleId && isDefaultVehicleLoading;
  const statsLoading = waitingForVehicleId || isStatsLoading;
  const monthlyLoading = waitingForVehicleId || isMonthlyLoading;
  const activityLoading = waitingForVehicleId || isActivityLoading;
  const remindersLoading = waitingForVehicleId || isRemindersLoading;

  const expenses = statsData?.expenses || {};
  const vehiclesCount = statsData?.vehicles || {};

  // Reuse fuel reminder + preferences already returned by /dashboard/upcoming-reminders (0 extra queries)
  const dashboardFuel = upcomingServices?.fuel || null;
  const gaugeExpenses = dashboardFuel
    ? [
        {
          vehicleId: defaultVehicleId,
          odometer: dashboardFuel.currentOdometer,
          date: dashboardFuel.refillDate,
          isFullTank: true,
          isLocked: false,
        },
      ]
    : [];
  const gaugeVehicles = defaultVehicle
    ? [
        {
          ...defaultVehicle,
          currentOdometer: dashboardFuel?.vehicleCurrentOdometer ?? dashboardFuel?.currentOdometer ?? 0,
        },
      ]
    : [];
  const gaugePreferences = dashboardFuel
    ? {
        fullTankDistance: dashboardFuel.fullTankDistance,
        reserveDistance: dashboardFuel.reserveDistance,
      }
    : DEFAULT_PREFERENCES;

  return (
    <div className="mx-auto max-w-7xl space-y-5 sm:space-y-8 pb-8 sm:pb-12">
      {/* Header Banner */}
      <DashboardHeader />

      {/* Summary KPI Cards */}
      <DashboardKpiCards expenses={expenses} vehicles={vehiclesCount} isLoading={statsLoading} />

      {/* Live Fuel Gauge */}
      <FuelReminderCard
        expenses={gaugeExpenses}
        vehicles={gaugeVehicles}
        preferences={gaugePreferences}
        isLoading={remindersLoading}
        compactOnMobile
      />

      {/* Expense Distribution Charts */}
      <DashboardCharts expenses={expenses} isLoading={statsLoading} />

      {/* Monthly Fuel & Maintenance Comparison Bar Chart */}
      <MonthlyComparisonCard
        data={monthlyComparison}
        isLoading={monthlyLoading}
      />

      {/* Grid Layout for Reminders & Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <DashboardRemindersCard upcomingServices={upcomingServices} isLoading={remindersLoading} />
        <RecentActivityCard activityList={recentActivity} isLoading={activityLoading} />
      </div>
    </div>
  );
}
