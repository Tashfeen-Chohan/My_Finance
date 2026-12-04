"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { VEHICLES_QUERY_KEY, DEFAULT_VEHICLE_QUERY_KEY } from "@/hooks/use-vehicles-query";

export function ServiceWorkerRegister() {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    const swUrl = "/service-worker.js";
    navigator.serviceWorker
      .register(swUrl)
      .then((registration) => {
        console.log("[PWA] Service Worker registered with scope:", registration.scope);
      })
      .catch((error) => {
        console.warn("[PWA] Service Worker registration failed, trying /sw.js fallback:", error);
        navigator.serviceWorker.register("/sw.js").catch((err) => {
          console.error("[PWA] Fallback service worker registration failed:", err);
        });
      });

    const handleSwMessage = (event) => {
      if (event.data?.type === "ODOMETER_UPDATED") {
        queryClient.invalidateQueries({ queryKey: VEHICLES_QUERY_KEY });
        queryClient.invalidateQueries({ queryKey: DEFAULT_VEHICLE_QUERY_KEY });
      }
    };

    navigator.serviceWorker.addEventListener("message", handleSwMessage);
    return () => navigator.serviceWorker.removeEventListener("message", handleSwMessage);
  }, [queryClient]);

  return null;
}
