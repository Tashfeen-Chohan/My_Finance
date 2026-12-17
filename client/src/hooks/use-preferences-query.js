import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/services/api-client";
import { DEFAULT_PREFERENCES } from "@/constants/preferences";
import { DASHBOARD_REMINDERS_KEY } from "./use-dashboard-query";

export const PREFERENCES_QUERY_KEY = ["user-preferences"];

export function usePreferences() {
  return useQuery({
    queryKey: PREFERENCES_QUERY_KEY,
    queryFn: async () => {
      const res = await apiClient.get("/preferences");
      if (!res.success) {
        throw new Error(res.error || "Failed to fetch user preferences");
      }
      return res.data?.data || DEFAULT_PREFERENCES;
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useUpdatePreferences() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (newPrefs) => {
      const payload = {
        fullTankDistance: Number(newPrefs.fullTankDistance || DEFAULT_PREFERENCES.fullTankDistance),
        reserveDistance: Number(newPrefs.reserveDistance || DEFAULT_PREFERENCES.reserveDistance),
      };

      const res = await apiClient.put("/preferences", payload);
      if (!res.success) {
        throw new Error(res.error || "Failed to update user preferences");
      }
      return res.data?.data;
    },
    onSuccess: (updatedData) => {
      if (updatedData) {
        queryClient.setQueryData(PREFERENCES_QUERY_KEY, updatedData);
        queryClient.invalidateQueries({ queryKey: PREFERENCES_QUERY_KEY });
        queryClient.invalidateQueries({ queryKey: ["fuel-gauge"] });
        queryClient.invalidateQueries({ queryKey: DASHBOARD_REMINDERS_KEY });
      }
    },
  });
}
