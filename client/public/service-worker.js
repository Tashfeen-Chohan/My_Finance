// Service Worker for RideLedger PWA
const CACHE_NAME = "rideledger-v2";
const STATIC_ASSETS = [
  "/",
  "/manifest.json",
  "/favicon.ico",
  "/icons/icon-192x192.png",
  "/icons/icon-512x512.png",
  "/icons/apple-touch-icon.png",
  "/icons/maskable-icon-512x512.png",
];

const isLocalhost =
  self.location.hostname === "localhost" || self.location.hostname === "127.0.0.1";

let importedWorkbox = false;
if (!isLocalhost) {
  try {
    importScripts("/sw.js");
    importedWorkbox = true;
  } catch {
    importedWorkbox = false;
  }
}

if (!importedWorkbox) {
  self.addEventListener("install", (event) => {
    if (!isLocalhost) {
      event.waitUntil(
        caches
          .open(CACHE_NAME)
          .then((cache) => Promise.allSettled(STATIC_ASSETS.map((url) => cache.add(url))))
      );
    }
    self.skipWaiting();
  });

  self.addEventListener("activate", (event) => {
    event.waitUntil(
      caches
        .keys()
        .then((names) =>
          Promise.all(
            names
              .filter((name) => isLocalhost || name !== CACHE_NAME)
              .map((name) => caches.delete(name))
          )
        )
    );
    self.clients.claim();
  });

  if (!isLocalhost) {
    self.addEventListener("fetch", (event) => {
      if (event.request.method !== "GET") return;
      if (new URL(event.request.url).pathname.startsWith("/api/")) return;

      event.respondWith(
        fetch(event.request)
          .then((response) => {
            if (response?.status === 200 && response.type === "basic") {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
            }
            return response;
          })
          .catch(() =>
            caches
              .match(event.request)
              .then(
                (cached) =>
                  cached ||
                  (event.request.headers.get("accept")?.includes("text/html")
                    ? caches.match("/")
                    : undefined)
              )
          )
      );
    });
  }
}

function getSwAuthContext() {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open("rideledger-sw-db", 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains("meta")) {
          req.result.createObjectStore("meta");
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("meta")) {
          db.close();
          return resolve(null);
        }
        const getReq = db.transaction("meta", "readonly").objectStore("meta").get("auth");
        getReq.onsuccess = () => {
          db.close();
          resolve(getReq.result || null);
        };
        getReq.onerror = () => {
          db.close();
          resolve(null);
        };
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function showOdometerResult(title, body, url) {
  return self.registration.showNotification(title, {
    body,
    icon: "/icons/icon-192x192.png",
    badge: "/icons/icon-72x72.png",
    tag: "odometer-update-result",
    data: { url },
  });
}

async function openOrFocusUrl(targetUrl) {
  const clientList = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const client of clientList) {
    if ("focus" in client) {
      await client.navigate(targetUrl);
      return client.focus();
    }
  }
  return self.clients.openWindow?.(targetUrl);
}

async function handleOdometerReply(rawReply, data, fallbackUrl) {
  const trimmed = String(rawReply || "").trim();
  const parsedOdo = Number(trimmed);
  if (!trimmed || Number.isNaN(parsedOdo) || parsedOdo < 0) {
    return showOdometerResult(
      "Invalid Odometer Reading",
      `"${trimmed}" is not a valid number. Tap to update in app.`,
      fallbackUrl
    );
  }

  const auth = await getSwAuthContext();
  if (!auth?.apiUrl || !data.vehicleId) {
    return openOrFocusUrl(fallbackUrl);
  }

  const headers = { "Content-Type": "application/json" };
  if (auth.token) headers["Authorization"] = `Bearer ${auth.token}`;

  try {
    const res = await fetch(`${auth.apiUrl}/vehicles/${data.vehicleId}/odometer`, {
      method: "PATCH",
      headers,
      credentials: "include",
      body: JSON.stringify({ currentOdometer: parsedOdo }),
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return showOdometerResult(
        "Odometer Not Updated",
        `${json.error || json.message || "Update failed"}. Tap to open Fuel Gauge.`,
        fallbackUrl
      );
    }

    const unit = data.unit || "km";
    const fullTank = Number(data.fullTankDistance || 400);
    const reserveDist = Number(data.reserveDistance || 80);
    const delta = Math.max(0, parsedOdo - Number(data.currentOdometer || parsedOdo));
    const newRemaining = Math.max(0, Number(data.kmRemaining || 0) - delta);
    const newPercent = Math.max(0, Math.min(100, Math.round((newRemaining / fullTank) * 100)));
    const filledBlocks =
      newPercent > 0 ? Math.max(1, Math.round((newPercent / 100) * 5)) : 0;
    const fillBlock = newRemaining <= 0 ? "🟥" : newRemaining <= reserveDist ? "🟧" : "🟦";
    const fuelBar = `${fillBlock.repeat(filledBlocks)}${"⬜".repeat(5 - filledBlocks)}`;

    const openClients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    openClients.forEach((client) =>
      client.postMessage({
        type: "ODOMETER_UPDATED",
        vehicleId: data.vehicleId,
        currentOdometer: parsedOdo,
      })
    );

    return showOdometerResult(
      `${data.vehicleName || "Vehicle"} • ${parsedOdo.toLocaleString()} ${unit} (Updated)`,
      `${fuelBar} ${newPercent}% (~${newRemaining.toLocaleString()} ${unit} left)`,
      "/fuel"
    );
  } catch {
    return showOdometerResult("Network Error", "Could not reach server. Tap to update in app.", fallbackUrl);
  }
}

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { title: "RideLedger", body: event.data.text() };
  }

  const unit = payload.unit || "km";
  const currentOdo = payload.currentOdometer ?? "";
  const actions = payload.vehicleId
    ? [
        {
          action: "update-odometer",
          type: "text",
          title: "Update Odometer",
          placeholder: currentOdo !== "" ? `Current: ${currentOdo} ${unit}` : `Enter ${unit}`,
        },
        { action: "open-app", title: "Open Gauge" },
      ]
    : [{ action: "open-app", title: "Open Gauge" }];

  event.waitUntil(
    self.registration.showNotification(payload.title || "RideLedger • Odometer Check-In", {
      body: payload.body || "Tap to update your current odometer reading.",
      icon: "/icons/icon-192x192.png",
      badge: "/icons/icon-72x72.png",
      tag: payload.tag || "odometer-reminder",
      renotify: true,
      data: payload,
      actions,
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  const data = event.notification.data || {};
  const targetUrl = data.url || "/fuel?action=odometer";
  event.notification.close();

  if (event.action === "update-odometer" && event.reply !== undefined) {
    event.waitUntil(handleOdometerReply(event.reply, data, targetUrl));
    return;
  }

  event.waitUntil(openOrFocusUrl(targetUrl));
});
