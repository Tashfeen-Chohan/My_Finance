"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/use-auth-store";
import { apiClient } from "@/services/api-client";
import { Sidebar } from "./sidebar";
import { Header } from "./header";
import { MobileNav } from "./mobile-nav";
import { AmbientBackground } from "./ambient-background";
import { SplashScreen } from "./splash-screen";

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

export function AppLayout({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isAuthenticated, isInitialized, checkAuthSession } = useAuthStore();
  const [isBackendReady, setIsBackendReady] = useState(false);

  const isLoginPage = pathname === "/login";
  const isPublicPage = isLoginPage;

  useEffect(() => {
    const controller = new AbortController();
    const safetyTimer = setTimeout(() => setIsBackendReady(true), 10000);

    Promise.allSettled([
      wakeBackendWithRetry(controller.signal),
      checkAuthSession(),
    ]).finally(() => {
      clearTimeout(safetyTimer);
      if (!controller.signal.aborted) {
        setIsBackendReady(true);
      }
    });

    return () => {
      clearTimeout(safetyTimer);
      controller.abort();
    };
  }, [checkAuthSession]);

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

  // Show animated splash screen while waking Vercel backend + DB or verifying initial session
  if (!isBackendReady || (!isInitialized && !isAuthenticated)) {
    return <SplashScreen />;
  }

  // If unauthenticated on private route, return null while router redirects to /login
  if (!isAuthenticated) {
    return null;
  }

  // Authenticated layout with navigation, sidebars, and ambient background glow
  return (
    <div className="bg-background relative flex min-h-screen">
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
