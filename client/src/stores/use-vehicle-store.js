import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { apiClient } from "@/services/api-client";

export const DEFAULT_VEHICLE_ID_STORAGE_KEY = "my_finance_default_vehicle_id";

export function getStoredDefaultVehicleId() {
  const inStore = useVehicleStore.getState().defaultVehicleId;
  if (inStore) return inStore;
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(DEFAULT_VEHICLE_ID_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.state?.defaultVehicleId || null;
  } catch {
    return null;
  }
}

export const useVehicleStore = create(
  persist(
    (set) => ({
      defaultVehicle: null,
      defaultVehicleId: null,
      isLoading: false,

      setDefaultVehicle: (vehicle) => {
        if (!vehicle) {
          set({ defaultVehicle: null, defaultVehicleId: null });
          return;
        }
        const vehicleId = vehicle.id || vehicle._id || null;
        set({ defaultVehicle: vehicle, defaultVehicleId: vehicleId });
      },

      fetchDefaultVehicle: async () => {
        set({ isLoading: true });
        try {
          const res = await apiClient.get("/vehicles/default");
          if (res.success && res.data) {
            const vehicle = res.data.data || res.data;
            const vehicleId = vehicle?.id || vehicle?._id || null;
            set({ defaultVehicle: vehicle, defaultVehicleId: vehicleId, isLoading: false });
            return vehicle;
          }
        } catch (error) {
          console.error("Failed to fetch default vehicle:", error);
        } finally {
          set({ isLoading: false });
        }
        return null;
      },
    }),
    {
      name: DEFAULT_VEHICLE_ID_STORAGE_KEY,
      storage: createJSONStorage(() => (typeof window !== "undefined" ? localStorage : undefined)),
      partialize: (state) => ({ defaultVehicleId: state.defaultVehicleId }),
    }
  )
);
