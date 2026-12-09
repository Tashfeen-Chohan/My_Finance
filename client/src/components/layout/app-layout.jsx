"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/stores/use-auth-store";
import { useVehicleStore, DEFAULT_VEHICLE_ID_STORAGE_KEY } from "@/stores/use-vehicle-store";
import { apiClient, getStoredToken } from "@/services/api-client";
import {
  DASHBOARD_STATS_KEY,
  DASHBOARD_RECENT_ACTIVITY_KEY,
  DASHBOARD_REMINDERS_KEY,
  DASHBOARD_MONTHLY_KEY,
} from "@/hooks/use-dashboard-query";
import { VEHICLES_QUERY_KEY, DEFAULT_VEHICLE_QUERY_KEY } from "@/hooks/use-vehicles-query";
import { Sidebar } from "./sidebar";
import { Header } from "./header";
import { MobileNav } from "./mobile-nav";
import { AmbientBackground } from "./ambient-background";
import { SplashScreen } from "./splash-screen";

const MIN_SPLASH_DURATION_MS = 2800;

async function wakeBackendWithRetry(signal) {
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (signal.aborted) return;
    try {
      const res = await apiClient.get("/health");
      if (res.success && res.data?.dbConnected !== false) {
        return;
      }
    } catch {
      // Retry on transient cold-start error
    }
    if (attempt < maxAttempts) {
      await new Promise((r) => setTimeout(r, 1200));
    }
  }
}

function getStoredDefaultVehicleId() {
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

async function prefetchDashboardQueries(queryClient) {
  try {
    let vehicleId = getStoredDefaultVehicleId();

    const vehiclesPromise = queryClient.fetchQuery({
      queryKey: VEHICLES_QUERY_KEY,
      queryFn: async () => {
        const res = await apiClient.get("/vehicles");
        if (!res.success) throw new Error(res.error || "Failed to fetch vehicles");
        const list = res.data?.data || [];
        const def = list.find((v) => v.isDefault) || list[0] || null;
        if (def) {
          useVehicleStore.getState().setDefaultVehicle(def);
          queryClient.setQueryData(DEFAULT_VEHICLE_QUERY_KEY, def);
        }
        return list;
      },
      staleTime: 5 * 60 * 1000,
    });

    if (!vehicleId) {
      const list = await vehiclesPromise;
      const def = list.find((v) => v.isDefault) || list[0] || null;
      vehicleId = def?.id || def?._id || null;
    }

    if (!vehicleId) return;

    await Promise.allSettled([
      vehiclesPromise,
      queryClient.prefetchQuery({
        queryKey: [...DASHBOARD_STATS_KEY, vehicleId],
        queryFn: async () => {
          const res = await apiClient.get(`/dashboard/stats?vehicleId=${vehicleId}`);
          if (!res.success) throw new Error(res.error || "Failed to fetch dashboard stats");
          return res.data?.data;
        },
        staleTime: 5 * 60 * 1000,
      }),
      queryClient.prefetchQuery({
        queryKey: [...DASHBOARD_MONTHLY_KEY, vehicleId],
        queryFn: async () => {
          const res = await apiClient.get(`/dashboard/monthly-comparison?vehicleId=${vehicleId}`);
          if (!res.success) throw new Error(res.error || "Failed to fetch monthly comparison");
          return res.data?.data || [];
        },
        staleTime: 5 * 60 * 1000,
      }),
      queryClient.prefetchQuery({
        queryKey: [...DASHBOARD_RECENT_ACTIVITY_KEY, vehicleId],
        queryFn: async () => {
          const res = await apiClient.get(`/dashboard/recent-activity?vehicleId=${vehicleId}`);
          if (!res.success) throw new Error(res.error || "Failed to fetch recent activity");
          return res.data?.data || [];
        },
        staleTime: 5 * 60 * 1000,
      }),
      queryClient.prefetchQuery({
        queryKey: [...DASHBOARD_REMINDERS_KEY, vehicleId],
        queryFn: async () => {
          const res = await apiClient.get(`/dashboard/upcoming-reminders?vehicleId=${vehicleId}`);
          if (!res.success) throw new Error(res.error || "Failed to fetch upcoming reminders");
          return res.data?.data || [];
        },
        staleTime: 5 * 60 * 1000,
      }),
    ]);
  } catch {
    // Non-blocking: DashboardPage hooks will still handle retries if needed
  }
}

export function AppLayout({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isAuthenticated, isInitialized, checkAuthSession } = useAuthStore();
  const [isBackendReady, setIsBackendReady] = useState(false);

  const isLoginPage = pathname === "/login";
  const isPublicPage = isLoginPage;

  useEffect(() => {
    const controller = new AbortController();
    const safetyTimer = setTimeout(() => setIsBackendReady(true), 10000);
    const minSplashTimer = new Promise((resolve) => setTimeout(resolve, MIN_SPLASH_DURATION_MS));

    const hasToken = Boolean(getStoredToken());
    const tasks = [
      wakeBackendWithRetry(controller.signal),
      checkAuthSession().then((ok) => {
        if (ok && !hasToken) {
          return prefetchDashboardQueries(queryClient);
        }
        return undefined;
      }),
      minSplashTimer,
    ];

    if (hasToken) {
      tasks.push(prefetchDashboardQueries(queryClient));
    }

    Promise.allSettled(tasks).finally(() => {
      clearTimeout(safetyTimer);
      if (!controller.signal.aborted) {
        setIsBackendReady(true);
      }
    });

    return () => {
      clearTimeout(safetyTimer);
      controller.abort();
    };
  }, [checkAuthSession, queryClient]);

  useEffect(() => {
    if (isInitialized) {
      if (!isAuthenticated && !isPublicPage) {
        router.replace("/login");
      } else if (isAuthenticated && isLoginPage) {
        router.replace("/");
      }
    }
  }, [isInitialized, isAuthenticated, isLoginPage, isPublicPage, router]);

  // If on login or public page, render standalone view with ambient background
  if (isPublicPage) {
    return (
      <div className="bg-background relative min-h-screen">
        <AmbientBackground />
        <div className="relative z-10">{children}</div>
      </div>
    );
  }

  // Show animated splash screen while waking backend, verifying session, and prefetching dashboard queries
  if (!isBackendReady || (!isInitialized && !isAuthenticated)) {
    return <SplashScreen />;
  }

  // If unauthenticated on private route, return null while router redirects to /login
  if (!isAuthenticated) {
    return null;
  }

  // Authenticated layout with navigation, sidebars, and smooth entrance transition
  return (
    <div
      style={{ animation: "appContentFadeIn 650ms cubic-bezier(0.16, 1, 0.3, 1) both" }}
      className="bg-background relative flex min-h-screen"
    >
      <style>{`
        @keyframes appContentFadeIn {
          from {
            opacity: 0;
            transform: translateY(6px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
      <AmbientBackground />
      <Sidebar />
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <Header />
        <main className="flex-1 overflow-y-auto p-4 pb-24 md:p-6 md:pb-8">{children}</main>
      </div>
      <MobileNav />
    </div>
  );
}
