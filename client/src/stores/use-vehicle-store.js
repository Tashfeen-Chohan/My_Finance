import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { apiClient } from "@/services/api-client";

export const DEFAULT_VEHICLE_STORAGE_KEY = "my_finance_default_vehicle";
const LEGACY_DEFAULT_VEHICLE_ID_KEY = "my_finance_default_vehicle_id";

/**
 * Picks only stable, frequently used vehicle metadata for localStorage.
 * Intentionally excludes volatile fields like currentOdometer.
 */
export function pickDefaultVehicleMeta(vehicle) {
  if (!vehicle || typeof vehicle !== "object") return null;
  const rawId = vehicle.id || vehicle._id;
  if (!rawId) return null;
  const id = String(rawId);

  return {
    id,
    _id: id,
    name: vehicle.name || "",
    make: vehicle.make || "",
    model: vehicle.model || "",
    year: vehicle.year ?? undefined,
    licensePlate: vehicle.licensePlate || "",
    fuelType: vehicle.fuelType || "petrol",
    mileageUnit: vehicle.mileageUnit || "km",
    initialOdometer: Number(vehicle.initialOdometer || 0),
    isDefault: Boolean(vehicle.isDefault),
  };
}

let inFlightDefaultFetch = null;

export function getStoredDefaultVehicle() {
  const inStore = useVehicleStore.getState().defaultVehicle;
  if (inStore) return inStore;
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(DEFAULT_VEHICLE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return pickDefaultVehicleMeta(parsed?.state?.defaultVehicle);
  } catch {
    return null;
  }
}

export function getStoredDefaultVehicleId() {
  return getStoredDefaultVehicle()?.id || null;
}

export function clearStoredDefaultVehicle() {
  useVehicleStore.getState().clearDefaultVehicle();
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(DEFAULT_VEHICLE_STORAGE_KEY);
      window.localStorage.removeItem(LEGACY_DEFAULT_VEHICLE_ID_KEY);
    } catch {
      // Ignore storage cleanup errors
    }
  }
}

export const useVehicleStore = create(
  persist(
    (set, get) => ({
      defaultVehicle: null,
      defaultVehicleId: null,
      isLoading: false,
      hasHydrated: false,

      setHasHydrated: (hasHydrated) => set({ hasHydrated }),

      setDefaultVehicle: (vehicle) => {
        const meta = pickDefaultVehicleMeta(vehicle);
        if (!meta) {
          set({ defaultVehicle: null, defaultVehicleId: null });
          return null;
        }
        set({ defaultVehicle: meta, defaultVehicleId: meta.id });
        return meta;
      },

      clearDefaultVehicle: () => {
        set({ defaultVehicle: null, defaultVehicleId: null });
      },

      fetchDefaultVehicle: async (force = false) => {
        const existing = get().defaultVehicle;
        if (!force && existing) {
          return existing;
        }

        if (inFlightDefaultFetch) {
          return inFlightDefaultFetch;
        }

        set({ isLoading: true });
        inFlightDefaultFetch = (async () => {
          try {
            const res = await apiClient.get("/vehicles/default");
            if (res.success && res.data) {
              const rawVehicle = res.data.data || res.data;
              const meta = pickDefaultVehicleMeta(rawVehicle);
              set({
                defaultVehicle: meta,
                defaultVehicleId: meta?.id || null,
                isLoading: false,
              });
              return meta;
            }
          } catch (error) {
            console.error("Failed to fetch default vehicle:", error);
          } finally {
            set({ isLoading: false });
            inFlightDefaultFetch = null;
          }
          return null;
        })();

        return inFlightDefaultFetch;
      },
    }),
    {
      name: DEFAULT_VEHICLE_STORAGE_KEY,
      storage: createJSONStorage(() => (typeof window !== "undefined" ? window.localStorage : undefined)),
      partialize: (state) => ({ defaultVehicle: state.defaultVehicle }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          const meta = pickDefaultVehicleMeta(state.defaultVehicle);
          state.defaultVehicle = meta;
          state.defaultVehicleId = meta?.id || null;
          state.hasHydrated = true;
        }
        if (typeof window !== "undefined") {
          try {
            window.localStorage.removeItem(LEGACY_DEFAULT_VEHICLE_ID_KEY);
          } catch {
            // Ignore legacy cleanup errors
          }
        }
      },
    }
  )
);
