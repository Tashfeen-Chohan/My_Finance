import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/services/api-client";

export const NOTIFICATION_SETTINGS_KEY = ["notification-settings"];

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function useNotificationSettings() {
  return useQuery({
    queryKey: NOTIFICATION_SETTINGS_KEY,
    queryFn: async () => {
      const res = await apiClient.get("/notifications/settings");
      if (!res.success) {
        throw new Error(res.error || "Failed to fetch notification settings");
      }
      return res.data?.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}

function withTimeout(promise, ms, message) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timerId));
}

async function getActiveSwRegistration() {
  let registration = await navigator.serviceWorker.getRegistration();
  if (!registration) {
    registration = await navigator.serviceWorker.register("/service-worker.js");
  }
  return await withTimeout(
    navigator.serviceWorker.ready,
    8000,
    "Service Worker did not activate in time. Please refresh the page and try again."
  );
}

export function useSubscribePush() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ reminderTimes } = {}) => {
      if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
        throw new Error("Push notifications are not supported in this browser");
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        throw new Error("Notification permission was denied");
      }

      const keyRes = await apiClient.get("/notifications/vapid-public-key");
      if (!keyRes.success || !keyRes.data?.data?.publicKey) {
        throw new Error(keyRes.error || "Failed to fetch VAPID public key");
      }

      const registration = await getActiveSwRegistration();
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await withTimeout(
          registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(keyRes.data.data.publicKey),
          }),
          15000,
          "Browser push subscription timed out. Check your connection or browser push settings."
        );
      }

      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const subJson = subscription.toJSON();

      const res = await apiClient.post("/notifications/subscribe", {
        subscription: {
          endpoint: subJson.endpoint,
          keys: subJson.keys,
        },
        reminderTimes,
        timezone,
      });

      if (!res.success) {
        throw new Error(res.error || "Failed to save push subscription");
      }
      return res.data?.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(NOTIFICATION_SETTINGS_KEY, data);
    },
  });
}

export function useUnsubscribePush() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (typeof window !== "undefined" && "serviceWorker" in navigator) {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          const endpoint = subscription.endpoint;
          await subscription.unsubscribe();
          const res = await apiClient.post("/notifications/unsubscribe", { endpoint });
          if (!res.success) {
            throw new Error(res.error || "Failed to unsubscribe");
          }
          return res.data?.data;
        }
      }
      const res = await apiClient.patch("/notifications/schedule", { enabled: false });
      if (!res.success) {
        throw new Error(res.error || "Failed to disable reminders");
      }
      return res.data?.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(NOTIFICATION_SETTINGS_KEY, data);
    },
  });
}

export function useUpdateNotificationSchedule() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ enabled, reminderTimes, timezone }) => {
      const resolvedTz = timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const res = await apiClient.patch("/notifications/schedule", {
        enabled,
        reminderTimes,
        timezone: resolvedTz,
      });
      if (!res.success) {
        throw new Error(res.error || "Failed to update reminder schedule");
      }
      return res.data?.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(NOTIFICATION_SETTINGS_KEY, data);
    },
  });
}

export function useSendTestNotification() {
  return useMutation({
    mutationFn: async () => {
      const res = await apiClient.post("/notifications/test", {});
      if (!res.success) {
        throw new Error(res.error || "Failed to send test notification");
      }
      return res.data?.data;
    },
  });
}

