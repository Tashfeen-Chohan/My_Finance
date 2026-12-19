import get from "lodash/get";
import omitBy from "lodash/omitBy";
import trim from "lodash/trim";
import { useQuery, useInfiniteQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { apiClient } from "@/services/api-client";
import { VEHICLES_QUERY_KEY, ODOMETER_LOGS_QUERY_KEY } from "./use-vehicles-query";
import { invalidateDashboardQueries } from "./use-dashboard-query";

export const FUEL_QUERY_KEY = ["fuel-expenses"];
export const FUEL_STATS_QUERY_KEY = ["fuel-stats"];
export const FUEL_GAUGE_QUERY_KEY = ["fuel-gauge"];
export const FUEL_MONTHLY_QUERY_KEY = ["fuel-monthly"];
export const FUEL_TRENDS_QUERY_KEY = ["fuel-trends"];
export const FUEL_LOGS_QUERY_KEY = ["fuel-logs"];

export function useFuelStats(vehicleId) {
  return useQuery({
    queryKey: [...FUEL_STATS_QUERY_KEY, vehicleId],
    queryFn: async () => {
      const res = await apiClient.get(`/fuel-expenses/stats?vehicleId=${vehicleId}`);
      if (!res.success) {
        throw new Error(res.error || "Failed to fetch fuel stats");
      }
      return get(res, "data.data");
    },
    enabled: Boolean(vehicleId),
    staleTime: 5 * 60 * 1000,
  });
}

export async function fetchFuelGauge(vehicleId) {
  const res = await apiClient.get(`/vehicles/${vehicleId}/fuel-gauge`);
  if (!res.success) {
    throw new Error(res.error || "Failed to fetch fuel gauge");
  }
  return get(res, "data.data");
}

export function useFuelGauge(vehicleId) {
  return useQuery({
    queryKey: [...FUEL_GAUGE_QUERY_KEY, vehicleId],
    queryFn: () => fetchFuelGauge(vehicleId),
    enabled: Boolean(vehicleId),
    staleTime: 5 * 60 * 1000,
  });
}

export function useFuelMonthly({ vehicleId, page = 1, limit = 6 }) {
  return useQuery({
    queryKey: [...FUEL_MONTHLY_QUERY_KEY, { vehicleId, page, limit }],
    queryFn: async () => {
      const params = new URLSearchParams({
        vehicleId,
        page: String(page),
        limit: String(limit),
      });
      const res = await apiClient.get(`/fuel-expenses/monthly?${params.toString()}`);
      if (!res.success) {
        throw new Error(res.error || "Failed to fetch monthly fuel data");
      }
      return get(res, "data.data");
    },
    enabled: Boolean(vehicleId),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });
}

export function useFuelTrends({
  vehicleId,
  mode = "monthly",
  range = "6m",
  enabled = true,
}) {
  return useQuery({
    queryKey: [...FUEL_TRENDS_QUERY_KEY, { vehicleId, mode, range }],
    queryFn: async () => {
      const params = new URLSearchParams({
        vehicleId,
        mode,
        range,
      });
      const res = await apiClient.get(`/fuel-expenses/trends?${params.toString()}`);
      if (!res.success) {
        throw new Error(res.error || "Failed to fetch fuel trends");
      }
      return get(res, "data.data");
    },
    enabled: Boolean(vehicleId) && enabled,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });
}

export function useInfiniteFuelLogs({
  vehicleId,
  search = "",
  month = "",
  sortBy = "date",
  sortOrder = "desc",
  limit = 10,
}) {
  const cleanSearch = trim(search);

  return useInfiniteQuery({
    queryKey: [
      ...FUEL_LOGS_QUERY_KEY,
      { vehicleId, search: cleanSearch, month, sortBy, sortOrder, limit },
    ],
    initialPageParam: 1,
    queryFn: async ({ pageParam = 1 }) => {
      const cleanParams = omitBy(
        {
          vehicleId,
          page: String(pageParam),
          limit: String(limit),
          search: cleanSearch || undefined,
          month: month || undefined,
          sortBy,
          sortOrder,
        },
        (val) => val === undefined || val === ""
      );
      const queryString = new URLSearchParams(cleanParams).toString();
      const res = await apiClient.get(`/fuel-expenses/logs?${queryString}`);
      if (!res.success) {
        throw new Error(res.error || "Failed to fetch fuel logs");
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

export function useFuelExpenses(vehicleId = null) {
  return useQuery({
    queryKey: vehicleId ? [...FUEL_QUERY_KEY, vehicleId] : FUEL_QUERY_KEY,
    queryFn: async () => {
      const endpoint = vehicleId ? `/fuel-expenses/vehicle/${vehicleId}` : "/fuel-expenses";
      const res = await apiClient.get(endpoint);
      if (!res.success) {
        throw new Error(res.error || "Failed to fetch fuel expenses");
      }
      return res.data?.data || [];
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useAddFuelExpense() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data) => {
      const payload = {
        ...data,
        odometer: Number(data.odometer || 0),
        quantity: Number(data.quantity || 0),
        unitPrice: Number(data.unitPrice || 0),
        totalCost: Number(data.totalCost || (Number(data.quantity) * Number(data.unitPrice)).toFixed(2)),
        date: data.date || new Date().toISOString(),
        isFullTank: Boolean(data.isFullTank),
      };

      const res = await apiClient.post("/fuel-expenses", payload);
      if (!res.success) {
        throw new Error(res.error || "Failed to log fuel expense");
      }
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: FUEL_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FUEL_STATS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FUEL_GAUGE_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FUEL_MONTHLY_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FUEL_TRENDS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FUEL_LOGS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: VEHICLES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ODOMETER_LOGS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ["maintenance-stats"] });
      queryClient.invalidateQueries({ queryKey: ["maintenance-expenses", "upcoming"] });
      invalidateDashboardQueries(queryClient);
    },
  });
}

export function useUpdateFuelExpense() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }) => {
      const payload = {
        ...data,
        odometer: data.odometer !== undefined ? Number(data.odometer) : undefined,
        quantity: data.quantity !== undefined ? Number(data.quantity) : undefined,
        unitPrice: data.unitPrice !== undefined ? Number(data.unitPrice) : undefined,
        totalCost:
          data.totalCost !== undefined
            ? Number(data.totalCost)
            : data.quantity && data.unitPrice
            ? Number((Number(data.quantity) * Number(data.unitPrice)).toFixed(2))
            : undefined,
      };

      const res = await apiClient.put(`/fuel-expenses/${id}`, payload);
      if (!res.success) {
        throw new Error(res.error || "Failed to update fuel expense");
      }
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: FUEL_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FUEL_STATS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FUEL_GAUGE_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FUEL_MONTHLY_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FUEL_TRENDS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FUEL_LOGS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: VEHICLES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ODOMETER_LOGS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ["maintenance-stats"] });
      queryClient.invalidateQueries({ queryKey: ["maintenance-expenses", "upcoming"] });
      invalidateDashboardQueries(queryClient);
    },
  });
}

export function useDeleteFuelExpense() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id) => {
      const res = await apiClient.delete(`/fuel-expenses/${id}`);
      if (!res.success) {
        throw new Error(res.error || "Failed to delete fuel expense");
      }
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: FUEL_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FUEL_STATS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FUEL_GAUGE_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FUEL_MONTHLY_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FUEL_TRENDS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: FUEL_LOGS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: VEHICLES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ODOMETER_LOGS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ["maintenance-stats"] });
      queryClient.invalidateQueries({ queryKey: ["maintenance-expenses", "upcoming"] });
      invalidateDashboardQueries(queryClient);
    },
  });
}
