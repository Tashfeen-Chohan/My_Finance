"use client";

import React, { useState, useMemo, useEffect } from "react";
import debounce from "lodash/debounce";
import flatMap from "lodash/flatMap";
import get from "lodash/get";
import { useDefaultVehicle } from "@/hooks/use-vehicles-query";
import {
  useMaintenanceStats,
  useMaintenanceMonthly,
  useInfiniteMaintenanceLogs,
  useUpcomingServices,
  useAddMaintenance,
  useUpdateMaintenance,
  useDeleteMaintenance,
} from "@/hooks/use-maintenance-query";
import { MaintenanceHeader } from "@/components/maintenance/maintenance-header";
import { MaintenanceStatCards } from "@/components/maintenance/maintenance-stat-cards";
import { MaintenanceMonthlyChart } from "@/components/maintenance/maintenance-monthly-chart";
import { MaintenanceRemindersCard } from "@/components/maintenance/maintenance-reminders-card";
import { MaintenanceFilters } from "@/components/maintenance/maintenance-filters";
import { MaintenanceLogsList } from "@/components/maintenance/maintenance-logs-list";
import { MaintenanceDialog } from "@/components/maintenance/maintenance-dialog";
import { ViewMaintenanceDialog } from "@/components/maintenance/view-maintenance-dialog";
import { DeleteMaintenanceDialog } from "@/components/maintenance/delete-maintenance-dialog";
import { useToast } from "@/components/ui/use-toast";

export default function MaintenancePage() {
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [monthFilter, setMonthFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sortField, setSortField] = useState("date");
  const [sortOrder, setSortOrder] = useState("desc");
  const [monthlyPage, setMonthlyPage] = useState(1);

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
  const { data: maintenanceStats, isLoading: isStatsLoading } = useMaintenanceStats(defaultVehicleId);
  const {
    data: maintenanceMonthly,
    isLoading: isMonthlyLoading,
    isFetching: isMonthlyFetching,
  } = useMaintenanceMonthly({ vehicleId: defaultVehicleId, page: monthlyPage, limit: 6 });
  const {
    data: maintenanceLogsData,
    isLoading: isLogsLoading,
    isFetching: isLogsFetching,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteMaintenanceLogs({
    vehicleId: defaultVehicleId,
    search: debouncedSearch,
    category: selectedCategory,
    month: monthFilter,
    sortBy: sortField,
    sortOrder,
    limit: 10,
  });
  const { data: upcomingServices, isLoading: isRemindersLoading } = useUpcomingServices(defaultVehicleId);

  const waitingForVehicle = !defaultVehicleId && isDefaultVehicleLoading;
  const statsLoading = waitingForVehicle || isStatsLoading;
  const monthlyLoading = waitingForVehicle || isMonthlyLoading;
  const remindersLoading = waitingForVehicle || isRemindersLoading;
  const logsLoading = waitingForVehicle || isLogsLoading;

  const maintenanceLogs = flatMap(get(maintenanceLogsData, "pages", []), (page) => get(page, "logs", []));
  const totalLogsCount = get(maintenanceLogsData, "pages[0].pagination.total", 0);
  const activeVehicles = defaultVehicle ? [defaultVehicle] : [];

  const addMaintenanceMutation = useAddMaintenance();
  const updateMaintenanceMutation = useUpdateMaintenance();
  const deleteMaintenanceMutation = useDeleteMaintenance();

  const { toast } = useToast();

  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [maintenanceToView, setMaintenanceToView] = useState(null);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [maintenanceToEdit, setMaintenanceToEdit] = useState(null);

  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [maintenanceToDelete, setMaintenanceToDelete] = useState(null);

  const handleOpenViewModal = (item) => {
    setMaintenanceToView(item);
    setIsViewDialogOpen(true);
  };

  const handleOpenAddModal = () => {
    setMaintenanceToEdit(null);
    setIsDialogOpen(true);
  };

  const handleOpenEditModal = (item) => {
    setMaintenanceToEdit(item);
    setIsDialogOpen(true);
  };

  const handleOpenDeleteModal = (item) => {
    setMaintenanceToDelete(item);
    setIsDeleteDialogOpen(true);
  };

  const handleSubmitMaintenance = async (formData) => {
    try {
      if (maintenanceToEdit) {
        const id = maintenanceToEdit.id || maintenanceToEdit._id;
        await updateMaintenanceMutation.mutateAsync({ id, data: formData });
        toast({ title: "Record Updated", description: "Maintenance log updated successfully", variant: "success" });
      } else {
        await addMaintenanceMutation.mutateAsync(formData);
        toast({ title: "Maintenance Logged", description: "New vehicle service logged", variant: "success" });
      }
    } catch (err) {
      toast({
        title: "Action Failed",
        description: err instanceof Error ? err.message : "Maintenance log operation failed",
        variant: "destructive",
      });
    }
  };

  const handleConfirmDelete = async (id) => {
    try {
      await deleteMaintenanceMutation.mutateAsync(id);
      toast({ title: "Record Deleted", description: "Maintenance entry removed", variant: "success" });
    } catch (err) {
      toast({
        title: "Delete Failed",
        description: err instanceof Error ? err.message : "Could not delete maintenance entry",
        variant: "destructive",
      });
    }
  };

  const handleCompleteReminder = async (id, reminderType) => {
    try {
      const data = reminderType === "oil_change" ? { isOilChangeCompleted: true } : { isServiceCompleted: true };
      await updateMaintenanceMutation.mutateAsync({ id, data });
      toast({
        title: "Reminder Completed",
        description: `${reminderType === "oil_change" ? "Oil change" : "Service"} reminder marked as completed`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Action Failed",
        description: err instanceof Error ? err.message : "Failed to update reminder status",
        variant: "destructive",
      });
    }
  };

  const handleUndoReminder = async (id, reminderType) => {
    try {
      const data = reminderType === "oil_change" ? { isOilChangeCompleted: false } : { isServiceCompleted: false };
      await updateMaintenanceMutation.mutateAsync({ id, data });
      toast({
        title: "Reminder Restored",
        description: `${reminderType === "oil_change" ? "Oil change" : "Service"} reminder moved back to active`,
        variant: "info",
      });
    } catch (err) {
      toast({
        title: "Action Failed",
        description: err instanceof Error ? err.message : "Failed to restore reminder status",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 sm:space-y-8 pb-12">
      {/* Header Banner */}
      <MaintenanceHeader onLogMaintenance={handleOpenAddModal} />

      {/* Summary KPI Cards */}
      <MaintenanceStatCards stats={maintenanceStats} isLoading={statsLoading} />

      {/* Upcoming Reminders Card */}
      <MaintenanceRemindersCard
        upcomingServices={upcomingServices}
        vehicles={activeVehicles}
        isLoading={remindersLoading}
        onCompleteReminder={handleCompleteReminder}
        onUndoReminder={handleUndoReminder}
      />

      {/* Monthly Expenditure Bar Chart & Avg Cost */}
      <MaintenanceMonthlyChart
        data={maintenanceMonthly}
        isLoading={monthlyLoading}
        isFetching={isMonthlyFetching}
        onPageChange={setMonthlyPage}
      />

      {/* Filter and Search Bar */}
      <MaintenanceFilters
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        monthFilter={monthFilter}
        onMonthChange={setMonthFilter}
        sortField={sortField}
        onSortFieldChange={setSortField}
        sortOrder={sortOrder}
        onSortOrderChange={setSortOrder}
      />

      {/* Maintenance Logs History */}
      <MaintenanceLogsList
        logs={maintenanceLogs}
        totalCount={totalLogsCount}
        isLoading={logsLoading}
        isFetching={isLogsFetching}
        hasNextPage={hasNextPage}
        isFetchingNextPage={isFetchingNextPage}
        hasActiveFilters={Boolean(debouncedSearch || monthFilter || selectedCategory !== "all")}
        onLoadMore={fetchNextPage}
        onView={handleOpenViewModal}
        onLogMaintenance={handleOpenAddModal}
      />

      {/* Modals */}
      <ViewMaintenanceDialog
        open={isViewDialogOpen}
        onOpenChange={setIsViewDialogOpen}
        maintenance={maintenanceToView}
        vehicles={activeVehicles}
        onEdit={handleOpenEditModal}
        onDelete={handleOpenDeleteModal}
      />

      <MaintenanceDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        maintenanceToEdit={maintenanceToEdit}
        vehicles={activeVehicles}
        onSubmit={handleSubmitMaintenance}
      />

      <DeleteMaintenanceDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        maintenanceToDelete={maintenanceToDelete}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
