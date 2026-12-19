"use client";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { KpiCardsSkeleton, MonthlyChartSkeleton } from "./common-skeletons";

export function FuelStatCardsSkeleton({ count = 4 }) {
  return <KpiCardsSkeleton count={count} />;
}

export function LiveFuelGaugeSkeleton({ showActions = false }) {
  const radius = 84;
  const cx = 110;
  const cy = 104;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="p-4 sm:p-5 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 sm:gap-3.5 space-y-0">
        <div className="min-w-0 space-y-2.5 sm:space-y-1.5">
          <div className="flex items-center justify-between sm:justify-start gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-4 rounded shrink-0" />
              <Skeleton className="h-6 w-28 rounded" />
            </div>
            <Skeleton className="h-5 w-24 rounded-full shrink-0" />
          </div>
          <div className="hidden sm:flex flex-wrap items-center gap-1.5">
            <Skeleton className="h-6 w-32 rounded-md" />
            <Skeleton className="h-6 w-24 rounded-md" />
          </div>
          <div className="sm:hidden flex flex-wrap items-center justify-between gap-x-3 gap-y-1 w-full">
            <Skeleton className="h-4 w-32 rounded" />
            <Skeleton className="h-3.5 w-24 rounded" />
          </div>
        </div>

        {showActions && (
          <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
            <Skeleton className="h-9 sm:h-8 flex-1 sm:w-32 sm:flex-initial rounded-md" />
            <Skeleton className="h-9 sm:h-8 w-9 rounded-md shrink-0" />
            <Skeleton className="h-9 sm:h-8 w-9 rounded-md shrink-0" />
            <Skeleton className="h-9 sm:h-8 w-9 sm:w-20 rounded-md shrink-0" />
          </div>
        )}
      </CardHeader>

      <CardContent className="px-4 py-5 sm:p-5 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Column: Semi-Circular Instrument Cluster Gauge */}
          <div className="lg:col-span-5 h-full relative flex flex-col items-center justify-center rounded-2xl border border-border/70 bg-gradient-to-b from-secondary/40 via-secondary/20 to-background px-4 py-5 sm:p-5 shadow-inner">
            <div className="relative w-full max-w-[260px]">
              <svg viewBox="0 0 220 132" className="w-full h-auto overflow-visible" aria-hidden="true">
                <path
                  d={`M ${cx - (radius + 12)} ${cy} A ${radius + 12} ${radius + 12} 0 0 1 ${cx + (radius + 12)} ${cy}`}
                  fill="none"
                  className="stroke-border/40"
                  strokeWidth="1.5"
                />
                <path
                  d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
                  fill="none"
                  className="stroke-muted animate-pulse stroke-[13] sm:stroke-[10]"
                  strokeLinecap="round"
                />
              </svg>

              <div className="text-center -mt-3 space-y-1 flex flex-col items-center">
                <Skeleton className="h-9 w-16 rounded" />
                <Skeleton className="h-[22px] w-32 rounded-full" />
                <Skeleton className="h-3.5 w-24 rounded mt-1" />
              </div>
            </div>
          </div>

          {/* Right Column: Digital LED Fuel Bar & Odometer Targets */}
          <div className="lg:col-span-7 min-w-0 space-y-4">
            <div className="rounded-xl border border-border/70 bg-secondary/20 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <Skeleton className="h-4 w-28 sm:w-36 rounded" />
                <Skeleton className="h-4 w-24 sm:w-28 rounded" />
              </div>

              <div className="grid grid-cols-10 gap-1.5">
                {Array.from({ length: 10 }, (_, idx) => (
                  <Skeleton key={idx} className="h-3 rounded-sm" />
                ))}
              </div>

              <div className="flex items-center justify-between">
                <Skeleton className="h-3.5 w-3 rounded" />
                <Skeleton className="h-3.5 w-24 rounded" />
                <Skeleton className="h-3.5 w-3 rounded" />
              </div>
            </div>

            {/* Mobile Only: Slim Current Odo Bar + 2x2 Grid Skeleton */}
            <div className="sm:hidden space-y-3">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/30 px-3.5 py-3">
                <Skeleton className="h-4 w-28 rounded" />
                <Skeleton className="h-4 w-28 rounded" />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {Array.from({ length: 4 }, (_, idx) => (
                  <div key={idx} className="rounded-xl border border-border bg-secondary/30 p-3.5">
                    <Skeleton className="h-4 w-20 rounded" />
                    <Skeleton className="h-5 w-24 rounded mt-1" />
                    <Skeleton className="h-4 w-16 rounded mt-0.5" />
                  </div>
                ))}
              </div>
            </div>

            {/* Desktop Skeleton */}
            <div className="hidden sm:grid sm:grid-cols-3 gap-3">
              {Array.from({ length: 3 }, (_, idx) => (
                <div key={idx} className="rounded-xl border border-border bg-secondary/30 p-3.5">
                  <Skeleton className="h-4 w-24 rounded" />
                  <Skeleton className="h-6 w-24 rounded mt-1" />
                  <Skeleton className="h-4 w-20 rounded mt-0.5" />
                </div>
              ))}
            </div>

            <div className="hidden sm:grid sm:grid-cols-2 gap-3">
              {Array.from({ length: 2 }, (_, idx) => (
                <div key={idx} className="rounded-xl border border-border bg-secondary/30 p-3.5">
                  <Skeleton className="h-4 w-28 rounded" />
                  <Skeleton className="h-6 w-28 rounded mt-1" />
                  <Skeleton className="h-4 w-20 rounded mt-0.5" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Last Full Tank & Range Footer */}
        <div className="flex items-center justify-between gap-3 flex-wrap pt-4 sm:pt-3 border-t border-border/60">
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-8 w-8 rounded-lg shrink-0" />
            <div>
              <Skeleton className="h-4 w-20 rounded" />
              <Skeleton className="h-4 sm:h-5 w-16 rounded mt-0.5" />
            </div>
          </div>

          <div className="flex flex-col items-end min-w-0">
            <Skeleton className="h-4 w-24 rounded" />
            <Skeleton className="h-4 w-36 max-w-full sm:w-40 rounded mt-0.5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function FuelMonthlyChartSkeleton() {
  return <MonthlyChartSkeleton />;
}

export function FuelLogsListSkeleton({ count = 4 }) {
  return (
    <div className="space-y-4 md:space-y-8">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-xl border-2 border-slate-200 dark:border-slate-700/90 bg-card shadow-sm overflow-hidden md:pb-2"
        >
          {/* Card Top Bar */}
          <div className="px-3.5 py-3 sm:px-4 sm:py-3.5 bg-secondary/30 border-b border-border space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                <Skeleton className="h-9 w-9 sm:h-10 sm:w-10 shrink-0 rounded-xl" />
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                  <Skeleton className="h-4 sm:h-5 w-28 sm:w-36 rounded" />
                  <Skeleton className="h-4 w-4 sm:h-5 sm:w-20 rounded-full shrink-0" />
                </div>
              </div>

              <div className="flex flex-col items-end shrink-0">
                <Skeleton className="hidden sm:block h-2.5 w-8 rounded mb-1" />
                <Skeleton className="h-4 sm:h-5 w-20 sm:w-24 rounded" />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 w-full pt-2 border-t border-border/60">
              <Skeleton className="h-3.5 sm:h-4 w-20 sm:w-24 rounded" />
              <Skeleton className="h-3.5 sm:h-4 w-24 sm:w-32 rounded" />
            </div>
          </div>

          {/* Mobile Metrics */}
          <div className="sm:hidden p-3 space-y-2.5">
            {[0, 1].map((section) => (
              <div key={section} className="grid grid-cols-2 gap-2.5 rounded-lg bg-secondary/40 px-3 py-2">
                <div className="space-y-1">
                  <Skeleton className="h-3 w-12 rounded" />
                  <Skeleton className="h-4 w-16 rounded" />
                  <Skeleton className="h-3 w-20 rounded" />
                </div>
                <div className="border-l-2 border-slate-300 dark:border-slate-600/80 pl-3 space-y-1">
                  <Skeleton className="h-3 w-14 rounded" />
                  <Skeleton className="h-4 w-20 rounded" />
                  <Skeleton className="h-3 w-16 rounded" />
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Metrics */}
          <div className="hidden sm:block px-4 py-3">
            <div className="grid grid-cols-4 gap-3 rounded-lg bg-secondary/40 px-4 py-2.5">
              {Array.from({ length: 4 }).map((_, colIdx) => (
                <div
                  key={colIdx}
                  className={`space-y-1 min-w-0 ${
                    colIdx > 0 ? "border-l-2 border-slate-300 dark:border-slate-600/80 pl-3" : ""
                  }`}
                >
                  <Skeleton className="h-3.5 w-14 rounded" />
                  <Skeleton className="h-5 w-20 rounded" />
                  <Skeleton className="h-3.5 w-20 rounded" />
                </div>
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function FuelTrendsChartSkeleton() {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="p-4 sm:p-5 pb-4 border-b border-border flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 space-y-0">
        <div className="space-y-1.5">
          <Skeleton className="h-5 w-48 rounded" />
          <Skeleton className="h-3.5 w-64 max-w-full rounded" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-9 w-36 rounded-lg" />
          <Skeleton className="h-9 w-44 rounded-lg" />
        </div>
      </CardHeader>
      <CardContent className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-24 rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-64 sm:h-80 w-full rounded-xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
