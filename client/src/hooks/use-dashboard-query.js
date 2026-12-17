import get from "lodash/get";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { apiClient } from "@/services/api-client";

export const DASHBOARD_STATS_KEY = ["dashboard-stats"];
export const DASHBOARD_RECENT_ACTIVITY_KEY = ["dashboard-recent-activity"];
export const DASHBOARD_REMINDERS_KEY = ["dashboard-upcoming-reminders"];
export const DASHBOARD_MONTHLY_KEY = ["dashboard-monthly-comparison"];

const DASHBOARD_KEYS = [
  DASHBOARD_STATS_KEY,
  DASHBOARD_RECENT_ACTIVITY_KEY,
  DASHBOARD_REMINDERS_KEY,
  DASHBOARD_MONTHLY_KEY,
];

export function invalidateDashboardQueries(queryClient) {
  DASHBOARD_KEYS.forEach((queryKey) => {
    queryClient.invalidateQueries({ queryKey });
  });
}

export async function fetchDashboardStats(vehicleId) {
  const res = await apiClient.get(`/dashboard/stats?vehicleId=${vehicleId}`);
  if (!res.success) {
    throw new Error(res.error || "Failed to fetch dashboard stats");
  }
  return get(res, "data.data");
}

export async function fetchDashboardRecentActivity(vehicleId) {
  const res = await apiClient.get(`/dashboard/recent-activity?vehicleId=${vehicleId}`);
  if (!res.success) {
    throw new Error(res.error || "Failed to fetch recent activity");
  }
  return get(res, "data.data", []);
}

export async function fetchDashboardUpcomingReminders(vehicleId) {
  const res = await apiClient.get(`/dashboard/upcoming-reminders?vehicleId=${vehicleId}`);
  if (!res.success) {
    throw new Error(res.error || "Failed to fetch upcoming reminders");
  }
  return get(res, "data.data", []);
}

export async function fetchDashboardMonthlyComparison({ vehicleId, page = 1, limit = 6 }) {
  const params = new URLSearchParams({
    vehicleId,
    page: String(page),
    limit: String(limit),
  });
  const res = await apiClient.get(`/dashboard/monthly-comparison?${params.toString()}`);
  if (!res.success) {
    throw new Error(res.error || "Failed to fetch monthly comparison");
  }
  return get(res, "data.data");
}

export function useDashboardStats(vehicleId) {
  return useQuery({
    queryKey: [...DASHBOARD_STATS_KEY, vehicleId],
    queryFn: () => fetchDashboardStats(vehicleId),
    enabled: Boolean(vehicleId),
    staleTime: 5 * 60 * 1000,
  });
}

export function useDashboardRecentActivity(vehicleId) {
  return useQuery({
    queryKey: [...DASHBOARD_RECENT_ACTIVITY_KEY, vehicleId],
    queryFn: () => fetchDashboardRecentActivity(vehicleId),
    enabled: Boolean(vehicleId),
    staleTime: 5 * 60 * 1000,
  });
}

export function useDashboardUpcomingReminders(vehicleId) {
  return useQuery({
    queryKey: [...DASHBOARD_REMINDERS_KEY, vehicleId],
    queryFn: () => fetchDashboardUpcomingReminders(vehicleId),
    enabled: Boolean(vehicleId),
    staleTime: 5 * 60 * 1000,
  });
}

export function useDashboardMonthlyComparison({ vehicleId, page = 1, limit = 6 }) {
  return useQuery({
    queryKey: [...DASHBOARD_MONTHLY_KEY, { vehicleId, page, limit }],
    queryFn: () => fetchDashboardMonthlyComparison({ vehicleId, page, limit }),
    enabled: Boolean(vehicleId),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });
}
