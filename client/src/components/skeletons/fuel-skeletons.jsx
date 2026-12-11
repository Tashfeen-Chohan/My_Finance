"use client";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CardItemSkeleton, KpiCardsSkeleton } from "./common-skeletons";

export function FuelStatCardsSkeleton({ count = 4 }) {
  return <KpiCardsSkeleton count={count} />;
}

export function LiveFuelGaugeSkeleton({ compactOnMobile = false, showActions = false }) {
  const radius = 84;
  const cx = 110;
  const cy = 104;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="p-4 sm:p-5 pb-4 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5 space-y-0">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center justify-between sm:justify-start gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-4 rounded shrink-0" />
              <Skeleton className="h-6 w-32 rounded" />
            </div>
            <Skeleton className="h-5 w-24 rounded-full shrink-0" />
            <Skeleton className="hidden sm:inline-block h-4 w-20 rounded" />
          </div>
          <Skeleton className="h-4 w-52 max-w-full sm:w-64 rounded" />
        </div>

        {showActions && (
          <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
            <Skeleton className="h-9 sm:h-8 flex-1 sm:w-32 sm:flex-initial rounded-md" />
            <Skeleton className="h-9 sm:h-8 w-9 rounded-md shrink-0" />
            <Skeleton className={`h-9 sm:h-8 w-9 rounded-md shrink-0 ${compactOnMobile ? "hidden sm:inline-flex" : ""}`} />
            <Skeleton className={`h-9 sm:h-8 w-9 sm:w-20 rounded-md shrink-0 ${compactOnMobile ? "hidden sm:inline-flex" : ""}`} />
          </div>
        )}
      </CardHeader>

      <CardContent className="p-4 sm:p-5 space-y-4 sm:space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left Column: Semi-Circular Instrument Cluster Gauge */}
          <div className="lg:col-span-5 relative flex flex-col items-center justify-center rounded-2xl border border-border/70 bg-gradient-to-b from-secondary/40 via-secondary/20 to-background p-4 sm:p-5 shadow-inner">
            <div className={`relative w-full ${compactOnMobile ? "max-w-[210px] sm:max-w-[260px]" : "max-w-[260px]"}`}>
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
                {compactOnMobile && (
                  <div className="sm:hidden pt-1">
                    <Skeleton className="h-4 w-32 rounded" />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Digital LED Fuel Bar & Odometer Targets */}
          <div className={`lg:col-span-7 min-w-0 space-y-4 ${compactOnMobile ? "hidden sm:block" : ""}`}>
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {Array.from({ length: 3 }, (_, idx) => (
                <div key={idx} className="rounded-xl border border-border bg-secondary/30 p-3.5">
                  <Skeleton className="h-4 w-24 rounded" />
                  <Skeleton className="h-6 w-24 rounded mt-1" />
                  <Skeleton className="h-4 w-20 rounded mt-0.5" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Last Full Tank & Range Footer */}
        <div className={`flex items-center justify-between gap-3 flex-wrap pt-3 border-t border-border/60 ${compactOnMobile ? "hidden sm:flex" : ""}`}>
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
  return (
    <Card className="overflow-hidden">
      <CardHeader className="p-4 sm:p-5 pb-4 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5 space-y-0">
        <div className="space-y-1.5 min-w-0">
          <Skeleton className="h-6 w-36 rounded" />
          <Skeleton className="h-4 w-44 max-w-full rounded" />
        </div>

        <Skeleton className="h-9 sm:h-9 w-full sm:w-56 rounded-xl shrink-0" />
      </CardHeader>

      <CardContent className="p-5">
        <div className="flex h-52 items-end gap-3 sm:gap-6 pt-6 pb-2 px-1 border-b border-border">
          {[40, 65, 30, 85, 50, 75].map((heightPct, idx) => (
            <div key={idx} className="flex-1 min-w-0 flex flex-col items-center h-full justify-end">
              <Skeleton style={{ height: `${heightPct}%` }} className="w-full rounded-t-lg" />
            </div>
          ))}
        </div>

        <div className="flex justify-between gap-2 sm:gap-6 pt-3 px-1">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="flex-1 min-w-0 flex flex-col items-center space-y-1">
              <Skeleton className="h-4 w-8 sm:w-12 max-w-full rounded" />
              <Skeleton className="h-3.5 w-10 sm:w-14 max-w-full rounded" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function FuelLogsListSkeleton({ count = 4 }) {
  return (
    <div className="p-3 sm:p-4 space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <CardItemSkeleton key={i} />
      ))}
    </div>
  );
}
