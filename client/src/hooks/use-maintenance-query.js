import get from "lodash/get";
import omitBy from "lodash/omitBy";
import trim from "lodash/trim";
import { useQuery, useInfiniteQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { apiClient } from "@/services/api-client";
import { VEHICLES_QUERY_KEY, ODOMETER_LOGS_QUERY_KEY } from "./use-vehicles-query";
import { DASHBOARD_REMINDERS_KEY, DASHBOARD_STATS_KEY } from "./use-dashboard-query";

export const MAINTENANCE_QUERY_KEY = ["maintenance-expenses"];
export const MAINTENANCE_STATS_QUERY_KEY = ["maintenance-stats"];
export const MAINTENANCE_MONTHLY_QUERY_KEY = ["maintenance-monthly"];
export const MAINTENANCE_LOGS_QUERY_KEY = ["maintenance-logs"];
export const UPCOMING_MAINTENANCE_KEY = ["maintenance-expenses", "upcoming"];

export function useMaintenanceStats(vehicleId) {
  return useQuery({
    queryKey: [...MAINTENANCE_STATS_QUERY_KEY, vehicleId],
    queryFn: async () => {
      const res = await apiClient.get(`/maintenance/stats?vehicleId=${vehicleId}`);
      if (!res.success) {
        throw new Error(res.error || "Failed to fetch maintenance stats");
      }
      return get(res, "data.data");
    },
    enabled: Boolean(vehicleId),
    staleTime: 5 * 60 * 1000,
  });
}

export function useMaintenanceMonthly({ vehicleId, page = 1, limit = 6 }) {
  return useQuery({
    queryKey: [...MAINTENANCE_MONTHLY_QUERY_KEY, { vehicleId, page, limit }],
    queryFn: async () => {
      const params = new URLSearchParams({
        vehicleId,
        page: String(page),
        limit: String(limit),
      });
      const res = await apiClient.get(`/maintenance/monthly?${params.toString()}`);
      if (!res.success) {
        throw new Error(res.error || "Failed to fetch monthly maintenance data");
      }
      return get(res, "data.data");
    },
    enabled: Boolean(vehicleId),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });
}

export function useInfiniteMaintenanceLogs({
  vehicleId,
  search = "",
  category = "all",
  month = "",
  sortBy = "date",
  sortOrder = "desc",
  limit = 10,
}) {
  const cleanSearch = trim(search);

  return useInfiniteQuery({
    queryKey: [
      ...MAINTENANCE_LOGS_QUERY_KEY,
      { vehicleId, search: cleanSearch, category, month, sortBy, sortOrder, limit },
    ],
    initialPageParam: 1,
    queryFn: async ({ pageParam = 1 }) => {
      const cleanParams = omitBy(
        {
          vehicleId,
          page: String(pageParam),
          limit: String(limit),
          search: cleanSearch || undefined,
          category: category && category !== "all" ? category : undefined,
          month: month || undefined,
          sortBy,
          sortOrder,
        },
        (val) => val === undefined || val === ""
      );
      const queryString = new URLSearchParams(cleanParams).toString();
      const res = await apiClient.get(`/maintenance/logs?${queryString}`);
      if (!res.success) {
        throw new Error(res.error || "Failed to fetch maintenance logs");
      }
      return get(res, "data.data");
    },
    getNextPageParam: (lastPage) =>
      get(lastPage, "pagination.hasMore") ? get(lastPage, "pagination.page") + 1 : undefined,
    enabled: Boolean(vehicleId),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });
}

export function useMaintenanceLogs(vehicleId = null) {
  return useQuery({
    queryKey: vehicleId ? [...MAINTENANCE_QUERY_KEY, vehicleId] : MAINTENANCE_QUERY_KEY,
    queryFn: async () => {
      const endpoint = vehicleId ? `/maintenance/vehicle/${vehicleId}` : "/maintenance";
      const res = await apiClient.get(endpoint);
      if (!res.success) {
        throw new Error(res.error || "Failed to fetch maintenance logs");
      }
      return res.data?.data || [];
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useUpcomingServices(vehicleId) {
  return useQuery({
    queryKey: [...UPCOMING_MAINTENANCE_KEY, vehicleId],
    queryFn: async () => {
      const res = await apiClient.get(`/maintenance/upcoming?vehicleId=${vehicleId}`);
      if (!res.success) {
        throw new Error(res.error || "Failed to fetch upcoming service reminders");
      }
      return get(res, "data.data");
    },
    enabled: Boolean(vehicleId),
    staleTime: 5 * 60 * 1000,
  });
}

export function useAddMaintenance() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data) => {
      const res = await apiClient.post("/maintenance", data);
      if (!res.success) {
        throw new Error(res.error || "Failed to record maintenance expense");
      }
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: MAINTENANCE_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: MAINTENANCE_STATS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: MAINTENANCE_MONTHLY_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: MAINTENANCE_LOGS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: UPCOMING_MAINTENANCE_KEY });
      queryClient.invalidateQueries({ queryKey: VEHICLES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_REMINDERS_KEY });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_STATS_KEY });
      queryClient.invalidateQueries({ queryKey: ODOMETER_LOGS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ["fuel-gauge"] });
    },
  });
}

export function useUpdateMaintenance() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }) => {
      const res = await apiClient.put(`/maintenance/${id}`, data);
      if (!res.success) {
        throw new Error(res.error || "Failed to update maintenance record");
      }
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: MAINTENANCE_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: MAINTENANCE_STATS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: MAINTENANCE_MONTHLY_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: MAINTENANCE_LOGS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: UPCOMING_MAINTENANCE_KEY });
      queryClient.invalidateQueries({ queryKey: VEHICLES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_REMINDERS_KEY });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_STATS_KEY });
      queryClient.invalidateQueries({ queryKey: ODOMETER_LOGS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ["fuel-gauge"] });
    },
  });
}

export function useDeleteMaintenance() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id) => {
      const res = await apiClient.delete(`/maintenance/${id}`);
      if (!res.success) {
        throw new Error(res.error || "Failed to delete maintenance record");
      }
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: MAINTENANCE_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: MAINTENANCE_STATS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: MAINTENANCE_MONTHLY_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: MAINTENANCE_LOGS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: UPCOMING_MAINTENANCE_KEY });
      queryClient.invalidateQueries({ queryKey: VEHICLES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_REMINDERS_KEY });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_STATS_KEY });
      queryClient.invalidateQueries({ queryKey: ODOMETER_LOGS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ["fuel-gauge"] });
    },
  });
}
