"use client";

import React, { useState, useMemo, useEffect } from "react";
import debounce from "lodash/debounce";
import flatMap from "lodash/flatMap";
import get from "lodash/get";
import { useDefaultVehicle, useUpdateVehicleOdometer } from "@/hooks/use-vehicles-query";
import {
  useFuelStats,
  useFuelGauge,
  useFuelMonthly,
  useFuelTrends,
  useInfiniteFuelLogs,
  useAddFuelExpense,
  useUpdateFuelExpense,
  useDeleteFuelExpense,
} from "@/hooks/use-fuel-query";
import { useUpdatePreferences } from "@/hooks/use-preferences-query";
import { FuelHeader } from "@/components/fuel/fuel-header";
import { FuelStatCards } from "@/components/fuel/fuel-stat-cards";
import { LiveFuelGauge } from "@/components/fuel/live-fuel-gauge";
import { FuelAnalyticsSection } from "@/components/fuel/fuel-analytics-section";
import { FuelFilters } from "@/components/fuel/fuel-filters";
import { FuelLogsList } from "@/components/fuel/fuel-logs-list";
import { FuelDialog } from "@/components/fuel/fuel-dialog";
import { ViewFuelDialog } from "@/components/fuel/view-fuel-dialog";
import { DeleteFuelDialog } from "@/components/fuel/delete-fuel-dialog";
import { PreferencesDialog } from "@/components/fuel/preferences-dialog";
import { UpdateOdometerDialog } from "@/components/fuel/update-odometer-dialog";
import { OdometerHistoryDialog } from "@/components/fuel/odometer-history-dialog";
import { NotificationSettingsDialog } from "@/components/fuel/notification-settings-dialog";
import { useToast } from "@/components/ui/use-toast";

export default function FuelPage() {
  const [monthFilter, setMonthFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sortField, setSortField] = useState("date");
  const [sortOrder, setSortOrder] = useState("desc");
  const [monthlyPage, setMonthlyPage] = useState(1);
  const [activeChart, setActiveChart] = useState("monthly");
  const [trendsMode, setTrendsMode] = useState("monthly");
  const [trendsRange, setTrendsRange] = useState("6m");

  const debouncedSetSearch = useMemo(
    () => debounce((value) => setDebouncedSearch(value), 300),
    []
  );

  useEffect(() => {
    return () => debouncedSetSearch.cancel();
  }, [debouncedSetSearch]);

  const handleSearchChange = (value) => {
    setSearchQuery(value);
    debouncedSetSearch(value);
  };

  const { defaultVehicle, defaultVehicleId, isLoading: isDefaultVehicleLoading } = useDefaultVehicle();
  const { data: fuelStats, isLoading: isStatsLoading } = useFuelStats(defaultVehicleId);
  const { data: fuelGauge, isLoading: isGaugeLoading } = useFuelGauge(defaultVehicleId);
  const {
    data: fuelMonthly,
    isLoading: isMonthlyLoading,
    isFetching: isMonthlyFetching,
  } = useFuelMonthly({ vehicleId: defaultVehicleId, page: monthlyPage, limit: 6 });
  const {
    data: fuelTrends,
    isLoading: isTrendsLoading,
    isFetching: isTrendsFetching,
  } = useFuelTrends({
    vehicleId: defaultVehicleId,
    mode: trendsMode,
    range: trendsRange,
    enabled: activeChart === "trends",
  });
  const {
    data: fuelLogsData,
    isLoading: isLogsLoading,
    isFetching: isLogsFetching,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteFuelLogs({
    vehicleId: defaultVehicleId,
    search: debouncedSearch,
    month: monthFilter,
    sortBy: sortField,
    sortOrder,
    limit: 10,
  });

  const updatePreferencesMutation = useUpdatePreferences();

  const waitingForVehicle = !defaultVehicleId && isDefaultVehicleLoading;
  const statsLoading = waitingForVehicle || isStatsLoading;
  const gaugeLoading = waitingForVehicle || isGaugeLoading;
  const monthlyLoading = waitingForVehicle || isMonthlyLoading;
  const trendsLoading = activeChart === "trends" && (waitingForVehicle || isTrendsLoading);
  const logsLoading = waitingForVehicle || isLogsLoading;

  const fuelLogs = flatMap(get(fuelLogsData, "pages", []), (page) => get(page, "logs", []));
  const totalLogsCount = get(fuelLogsData, "pages[0].pagination.total", 0);
  const activeVehicles = defaultVehicle
    ? [{ ...defaultVehicle, currentOdometer: get(fuelGauge, "currentOdometer", 0) }]
    : [];

  const addFuelMutation = useAddFuelExpense();
  const updateFuelMutation = useUpdateFuelExpense();
  const deleteFuelMutation = useDeleteFuelExpense();
  const updateVehicleOdometerMutation = useUpdateVehicleOdometer();

  const { toast } = useToast();

  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [expenseToView, setExpenseToView] = useState(null);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [expenseToEdit, setExpenseToEdit] = useState(null);

  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState(null);

  const [isPrefDialogOpen, setIsPrefDialogOpen] = useState(false);
  const [isNotifDialogOpen, setIsNotifDialogOpen] = useState(false);
  const [isHistoryDialogOpen, setIsHistoryDialogOpen] = useState(false);
  const [isOdometerDialogOpen, setIsOdometerDialogOpen] = useState(() => {
    if (typeof window !== "undefined") {
      return new URLSearchParams(window.location.search).get("action") === "odometer";
    }
    return false;
  });
  const handleOpenOdometerModal = () => {
    setIsOdometerDialogOpen(true);
  };

  const handleOpenViewModal = (expense) => {
    setExpenseToView(expense);
    setIsViewDialogOpen(true);
  };

  const handleOpenAddModal = () => {
    setExpenseToEdit(null);
    setIsDialogOpen(true);
  };

  const handleOpenEditModal = (expense) => {
    setExpenseToEdit(expense);
    setIsDialogOpen(true);
  };

  const handleOpenDeleteModal = (expense) => {
    setExpenseToDelete(expense);
    setIsDeleteDialogOpen(true);
  };

  const handleSavePreferences = async (newPrefs) => {
    await updatePreferencesMutation.mutateAsync(newPrefs);
  };

  const handleSaveOdometer = async ({ id, currentOdometer }) => {
    await updateVehicleOdometerMutation.mutateAsync({ id, currentOdometer });
  };

  const handleSubmitExpense = async (formData) => {
    try {
      if (expenseToEdit) {
        const id = expenseToEdit.id || expenseToEdit._id;
        await updateFuelMutation.mutateAsync({ id, data: formData });
        toast({ title: "Refill Updated", description: "Fuel refill log updated successfully", variant: "success" });
      } else {
        await addFuelMutation.mutateAsync(formData);
        toast({ title: "Refill Logged", description: "New fuel refill recorded", variant: "success" });
      }
    } catch (err) {
      toast({
        title: "Action Failed",
        description: err instanceof Error ? err.message : "Fuel log operation failed",
        variant: "destructive",
      });
    }
  };

  const handleConfirmDelete = async (id) => {
    try {
      await deleteFuelMutation.mutateAsync(id);
      toast({ title: "Refill Deleted", description: "Fuel log entry removed", variant: "success" });
    } catch (err) {
      toast({
        title: "Delete Failed",
        description: err instanceof Error ? err.message : "Could not delete fuel entry",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 sm:space-y-8 pb-12">
      {/* Header Banner */}
      <FuelHeader onLogFuelRefill={handleOpenAddModal} />

      {/* KPI Stat Cards */}
      <FuelStatCards stats={fuelStats} isLoading={statsLoading} />

      {/* Real-Time Fuel Gauge & Range Card */}
      <LiveFuelGauge
        gauge={fuelGauge}
        isLoading={gaugeLoading}
        onOpenPreferences={() => setIsPrefDialogOpen(true)}
        onOpenNotifications={() => setIsNotifDialogOpen(true)}
        onUpdateOdometer={handleOpenOdometerModal}
        onOpenOdometerHistory={() => setIsHistoryDialogOpen(true)}
      />

      {/* Unified Fuel Analytics Section (Bar Chart / Line Trends) */}
      <FuelAnalyticsSection
        activeChart={activeChart}
        onChartChange={setActiveChart}
        monthlyData={fuelMonthly}
        monthlyLoading={monthlyLoading}
        monthlyFetching={isMonthlyFetching}
        onMonthlyPageChange={setMonthlyPage}
        trendsData={fuelTrends}
        trendsMode={trendsMode}
        trendsRange={trendsRange}
        onTrendsModeChange={setTrendsMode}
        onTrendsRangeChange={setTrendsRange}
        trendsLoading={trendsLoading}
        trendsFetching={isTrendsFetching}
      />

      {/* Filter and Search Bar */}
      <FuelFilters
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        monthFilter={monthFilter}
        onMonthChange={setMonthFilter}
        sortField={sortField}
        onSortFieldChange={setSortField}
        sortOrder={sortOrder}
        onSortOrderChange={setSortOrder}
      />

      {/* Refill Logs History */}
      <FuelLogsList
        expenses={fuelLogs}
        totalCount={totalLogsCount}
        vehicles={activeVehicles}
        isLoading={logsLoading}
        isFetching={isLogsFetching}
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        hasActiveFilters={Boolean(debouncedSearch || monthFilter)}
        onLoadMore={fetchNextPage}
        onView={handleOpenViewModal}
        onLogFuelRefill={handleOpenAddModal}
      />

      {/* Modals */}
      <PreferencesDialog
        open={isPrefDialogOpen}
        onOpenChange={setIsPrefDialogOpen}
        preferences={fuelGauge}
        onSave={handleSavePreferences}
        isLoading={updatePreferencesMutation.isPending}
      />

      <NotificationSettingsDialog
        open={isNotifDialogOpen}
        onOpenChange={setIsNotifDialogOpen}
      />

      <UpdateOdometerDialog
        open={isOdometerDialogOpen}
        onOpenChange={setIsOdometerDialogOpen}
        gauge={fuelGauge}
        onSave={handleSaveOdometer}
        isLoading={updateVehicleOdometerMutation.isPending}
      />

      <OdometerHistoryDialog
        open={isHistoryDialogOpen}
        onOpenChange={setIsHistoryDialogOpen}
      />

      <ViewFuelDialog
        open={isViewDialogOpen}
        onOpenChange={setIsViewDialogOpen}
        expense={expenseToView}
        vehicles={activeVehicles}
        onEdit={handleOpenEditModal}
        onDelete={handleOpenDeleteModal}
      />

      <FuelDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        expenseToEdit={expenseToEdit}
        vehicles={activeVehicles}
        onSubmit={handleSubmitExpense}
      />

      <DeleteFuelDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        expenseToDelete={expenseToDelete}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
