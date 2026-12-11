import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { apiClient, setStoredToken, getStoredToken } from "@/services/api-client";
import { clearPersistedQueryCache } from "@/components/providers/query-provider";
import { clearStoredDefaultVehicle } from "@/stores/use-vehicle-store";

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      isInitialized: false,

      setUser: (user) => set({ user, isAuthenticated: !!user }),

      loginWithGoogleCredential: async (credential) => {
        set({ isLoading: true });
        try {
          const res = await apiClient.post("/auth/google", { credential });
          if (res.success && res.data) {
            const token = res.data.token || res.data.accessToken;
            if (token) setStoredToken(token);

            const userObj = res.data.user || res.data;
            clearStoredDefaultVehicle();
            set({ user: userObj, isAuthenticated: true, isInitialized: true, isLoading: false });
            return { success: true };
          }
          set({ isLoading: false });
          return { success: false, error: res.error || "Authentication failed" };
        } catch (error) {
          const message = error instanceof Error ? error.message : "Google Login error";
          set({ isLoading: false });
          return { success: false, error: message };
        }
      },

      loginWithMockUser: async (mockData) => {
        set({ isLoading: true });
        try {
          const res = await apiClient.post("/auth/google", {
            mockUser: mockData || {
              googleId: "mock-google-id-999",
              email: "alex.finance@example.com",
              name: "Alex Dev",
              avatarUrl: "https://lh3.googleusercontent.com/a/default-user=s96-c",
            },
          });
          if (res.success && res.data) {
            const token = res.data.token || res.data.accessToken;
            if (token) setStoredToken(token);

            const userObj = res.data.user || res.data;
            clearStoredDefaultVehicle();
            set({ user: userObj, isAuthenticated: true, isInitialized: true, isLoading: false });
            return { success: true };
          }
          set({ isLoading: false });
          return { success: false, error: res.error || "Mock authentication failed" };
        } catch (error) {
          const message = error instanceof Error ? error.message : "Mock Login error";
          set({ isLoading: false });
          return { success: false, error: message };
        }
      },

      checkAuthSession: async () => {
        const token = getStoredToken();

        // If no token exists, clear session immediately without calling server
        if (!token) {
          clearPersistedQueryCache();
          clearStoredDefaultVehicle();
          set({ user: null, isAuthenticated: false, isInitialized: true, isLoading: false });
          return;
        }

        set({ isInitialized: true, isLoading: !get().isAuthenticated });

        try {
          const res = await apiClient.get("/auth/me");
          if (res.success && res.data) {
            const userObj = res.data.user || res.data;
            clearStoredDefaultVehicle();
            set({ user: userObj, isAuthenticated: true, isInitialized: true, isLoading: false });
          } else {
            setStoredToken(null);
            clearPersistedQueryCache();
            clearStoredDefaultVehicle();
            set({ user: null, isAuthenticated: false, isInitialized: true, isLoading: false });
          }
        } catch {
          setStoredToken(null);
          clearPersistedQueryCache();
          clearStoredDefaultVehicle();
          set({ user: null, isAuthenticated: false, isInitialized: true, isLoading: false });
        }
      },

      logout: async () => {
        set({ isLoading: true });
        try {
          await apiClient.post("/auth/logout");
        } finally {
          setStoredToken(null);
          clearPersistedQueryCache();
          clearStoredDefaultVehicle();
          set({ user: null, isAuthenticated: false, isLoading: false });
        }
      },
    }),
    {
      name: "my-finance-auth-storage",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.isInitialized = true;
        }
      },
    }
  )
);
