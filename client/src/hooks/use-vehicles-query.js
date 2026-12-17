import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/services/api-client";
import { useVehicleStore } from "@/stores/use-vehicle-store";
import { DASHBOARD_REMINDERS_KEY, DASHBOARD_STATS_KEY } from "./use-dashboard-query";

export const VEHICLES_QUERY_KEY = ["vehicles"];
export const DEFAULT_VEHICLE_QUERY_KEY = ["default-vehicle"];
export const ODOMETER_LOGS_QUERY_KEY = ["vehicle-odometer-logs"];

export function useVehicles() {
  const setDefaultVehicle = useVehicleStore((state) => state.setDefaultVehicle);

  return useQuery({
    queryKey: VEHICLES_QUERY_KEY,
    queryFn: async () => {
      const res = await apiClient.get("/vehicles");
      if (!res.success) {
        throw new Error(res.error || "Failed to fetch vehicles");
      }
      const vehiclesList = res.data?.data || [];
      const defaultV = vehiclesList.find((v) => v.isDefault) || vehiclesList[0] || null;
      if (defaultV) {
        setDefaultVehicle(defaultV);
      } else {
        useVehicleStore.getState().clearDefaultVehicle();
      }
      return vehiclesList;
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useDefaultVehicle() {
  const defaultVehicle = useVehicleStore((state) => state.defaultVehicle);
  const defaultVehicleId = useVehicleStore((state) => state.defaultVehicleId);
  const hasHydrated = useVehicleStore((state) => state.hasHydrated);
  const isStoreLoading = useVehicleStore((state) => state.isLoading);
  const fetchDefaultVehicle = useVehicleStore((state) => state.fetchDefaultVehicle);

  const query = useQuery({
    queryKey: DEFAULT_VEHICLE_QUERY_KEY,
    queryFn: async () => await fetchDefaultVehicle(true),
    enabled: hasHydrated && !defaultVehicle,
    initialData: defaultVehicle || undefined,
    staleTime: Infinity,
  });

  const resolvedVehicle = defaultVehicle || query.data || null;
  const resolvedVehicleId = resolvedVehicle?.id || defaultVehicleId || null;

  return {
    ...query,
    defaultVehicle: resolvedVehicle,
    defaultVehicleId: resolvedVehicleId,
    isLoading: !hasHydrated || (!resolvedVehicle && (query.isLoading || isStoreLoading)),
    refreshDefaultVehicle: () => fetchDefaultVehicle(true),
  };
}

export function useAddVehicle() {
  const queryClient = useQueryClient();
  const setDefaultVehicle = useVehicleStore((state) => state.setDefaultVehicle);

  return useMutation({
    mutationFn: async (data) => {
      const payload = {
        ...data,
        initialOdometer: Number(data.initialOdometer || 0),
        currentOdometer: Number(data.currentOdometer || data.initialOdometer || 0),
        year: data.year ? Number(data.year) : undefined,
      };

      const res = await apiClient.post("/vehicles", payload);
      if (!res.success) {
        throw new Error(res.error || "Failed to add vehicle");
      }
      return res.data?.data;
    },
    onSuccess: (newVehicle) => {
      if (newVehicle?.isDefault || !useVehicleStore.getState().defaultVehicle) {
        const meta = setDefaultVehicle(newVehicle);
        if (meta) queryClient.setQueryData(DEFAULT_VEHICLE_QUERY_KEY, meta);
      }
      queryClient.invalidateQueries({ queryKey: VEHICLES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ["fuel-gauge"] });
      queryClient.invalidateQueries({ queryKey: ["maintenance-stats"] });
      queryClient.invalidateQueries({ queryKey: ["maintenance-expenses", "upcoming"] });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_STATS_KEY });
    },
  });
}

export function useUpdateVehicle() {
  const queryClient = useQueryClient();
  const setDefaultVehicle = useVehicleStore((state) => state.setDefaultVehicle);
  const defaultVehicleId = useVehicleStore((state) => state.defaultVehicleId);

  return useMutation({
    mutationFn: async ({ id, data }) => {
      const payload = {
        ...data,
        currentOdometer: data.currentOdometer !== undefined ? Number(data.currentOdometer) : undefined,
        year: data.year ? Number(data.year) : undefined,
      };

      const res = await apiClient.put(`/vehicles/${id}`, payload);
      if (!res.success) {
        throw new Error(res.error || "Failed to update vehicle");
      }
      return res.data?.data;
    },
    onSuccess: (updatedVehicle) => {
      const updatedId = updatedVehicle?.id || updatedVehicle?._id;
      if (updatedVehicle) {
        queryClient.setQueryData(VEHICLES_QUERY_KEY, (oldList) =>
          Array.isArray(oldList)
            ? oldList.map((v) => ((v.id || v._id) === updatedId ? { ...v, ...updatedVehicle } : v))
            : oldList
        );
        if (updatedVehicle.isDefault || updatedId === defaultVehicleId) {
          const meta = setDefaultVehicle(updatedVehicle);
          queryClient.setQueryData(DEFAULT_VEHICLE_QUERY_KEY, meta);
        }
      }
      queryClient.invalidateQueries({ queryKey: VEHICLES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ["fuel-gauge"] });
      queryClient.invalidateQueries({ queryKey: ["maintenance-stats"] });
      queryClient.invalidateQueries({ queryKey: ["maintenance-expenses", "upcoming"] });
    },
  });
}

export function useUpdateVehicleOdometer() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, currentOdometer }) => {
      const res = await apiClient.patch(`/vehicles/${id}/odometer`, {
        currentOdometer: Number(currentOdometer),
      });
      if (!res.success) {
        throw new Error(res.error || "Failed to update odometer");
      }
      return res.data?.data;
    },
    onSuccess: (updatedVehicle) => {
      const updatedId = updatedVehicle?.id || updatedVehicle?._id;
      if (updatedVehicle) {
        queryClient.setQueryData(VEHICLES_QUERY_KEY, (oldList) =>
          Array.isArray(oldList)
            ? oldList.map((v) => ((v.id || v._id) === updatedId ? { ...v, ...updatedVehicle } : v))
            : oldList
        );
      }
      queryClient.invalidateQueries({ queryKey: VEHICLES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ODOMETER_LOGS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_REMINDERS_KEY });
      queryClient.invalidateQueries({ queryKey: ["fuel-gauge"] });
      queryClient.invalidateQueries({ queryKey: ["maintenance-stats"] });
      queryClient.invalidateQueries({ queryKey: ["maintenance-expenses", "upcoming"] });
    },
  });
}

export function useSetDefaultVehicle() {
  const queryClient = useQueryClient();
  const setDefaultVehicle = useVehicleStore((state) => state.setDefaultVehicle);

  return useMutation({
    mutationFn: async (id) => {
      const res = await apiClient.put(`/vehicles/${id}`, { isDefault: true });
      if (!res.success) {
        throw new Error(res.error || "Failed to set default vehicle");
      }
      return res.data?.data;
    },
    onSuccess: (updatedVehicle) => {
      if (updatedVehicle) {
        const meta = setDefaultVehicle(updatedVehicle);
        queryClient.setQueryData(DEFAULT_VEHICLE_QUERY_KEY, meta);
      }
      queryClient.invalidateQueries({ queryKey: VEHICLES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ["fuel-gauge"] });
      queryClient.invalidateQueries({ queryKey: ["maintenance-stats"] });
      queryClient.invalidateQueries({ queryKey: ["maintenance-expenses", "upcoming"] });
    },
  });
}

export function useDeleteVehicle() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id) => {
      const res = await apiClient.delete(`/vehicles/${id}`);
      if (!res.success) {
        throw new Error(res.error || "Failed to delete vehicle");
      }
      return res.data?.data;
    },
    onSuccess: async (_, deletedId) => {
      const currentDefaultId = useVehicleStore.getState().defaultVehicleId;
      if (deletedId === currentDefaultId) {
        useVehicleStore.getState().clearDefaultVehicle();
        queryClient.removeQueries({ queryKey: DEFAULT_VEHICLE_QUERY_KEY });
        const nextDefault = await useVehicleStore.getState().fetchDefaultVehicle(true);
        if (nextDefault) {
          queryClient.setQueryData(DEFAULT_VEHICLE_QUERY_KEY, nextDefault);
        }
      }
      queryClient.invalidateQueries({ queryKey: VEHICLES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ["fuel-gauge"] });
      queryClient.invalidateQueries({ queryKey: ["maintenance-stats"] });
      queryClient.invalidateQueries({ queryKey: ["maintenance-expenses", "upcoming"] });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_STATS_KEY });
    },
  });
}

export function useVehicleOdometerLogs(vehicleId, month = null, enabled = true) {
  return useInfiniteQuery({
    queryKey: [...ODOMETER_LOGS_QUERY_KEY, vehicleId, month],
    initialPageParam: 1,
    queryFn: async ({ pageParam = 1 }) => {
      const params = new URLSearchParams({
        page: String(pageParam),
        limit: "10",
      });
      if (month) params.set("month", month);
      const res = await apiClient.get(`/vehicles/${vehicleId}/odometer-logs?${params.toString()}`);
      if (!res.success) {
        throw new Error(res.error || "Failed to fetch odometer history");
      }
      return res.data?.data || { logs: [], total: 0, page: pageParam, limit: 10, hasMore: false };
    },
    getNextPageParam: (lastPage) => (lastPage?.hasMore ? lastPage.page + 1 : undefined),
    enabled: Boolean(vehicleId && enabled),
    staleTime: 0,
    gcTime: 0,
  });
}
