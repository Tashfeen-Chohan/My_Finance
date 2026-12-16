"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { KpiCardsSkeleton, MonthlyChartSkeleton } from "./common-skeletons";

export function MaintenanceStatCardsSkeleton({ count = 4 }) {
  return <KpiCardsSkeleton count={count} />;
}

export function MaintenanceMonthlyChartSkeleton() {
  return <MonthlyChartSkeleton />;
}

export function MaintenanceRemindersSkeleton({ count = 2 }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-xl border-2 border-slate-200 dark:border-slate-700/90 bg-card p-3.5 sm:p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 flex-1 min-w-0">
              <Skeleton className="h-10 w-10 rounded-xl shrink-0" />
              <div className="space-y-2 flex-1">
                <Skeleton className="h-3.5 w-24 rounded" />
                <Skeleton className="h-5 w-40 rounded" />
              </div>
            </div>
            <Skeleton className="h-6 w-24 rounded-lg shrink-0" />
          </div>
          <Skeleton className="h-11 w-full rounded-xl" />
        </div>
      ))}
    </div>
  );
}

export function MaintenanceLogsListSkeleton({ count = 4 }) {
  return (
    <div className="space-y-4 md:space-y-7">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-xl border-2 border-slate-200 dark:border-slate-700/90 bg-card shadow-sm overflow-hidden md:pb-2"
        >
          {/* Mobile View */}
          <div className="sm:hidden p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
                <div className="space-y-1.5 min-w-0">
                  <Skeleton className="h-4 w-32 rounded" />
                  <Skeleton className="h-3 w-20 rounded" />
                </div>
              </div>
              <Skeleton className="h-4 w-20 rounded shrink-0" />
            </div>

            <div className="grid grid-cols-2 gap-2.5 rounded-lg bg-secondary/40 px-3 py-2">
              <div className="space-y-1">
                <Skeleton className="h-3 w-10 rounded" />
                <Skeleton className="h-4 w-20 rounded" />
              </div>
              <div className="border-l-2 border-slate-300 dark:border-slate-600/80 pl-3 space-y-1">
                <Skeleton className="h-3 w-14 rounded" />
                <Skeleton className="h-4 w-20 rounded" />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-3.5 w-24 rounded" />
              <Skeleton className="h-3.5 w-14 rounded" />
            </div>
          </div>

          {/* Desktop View */}
          <div className="hidden sm:block">
            <div className="px-4 py-3.5 bg-secondary/30 border-b border-border space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
                  <div className="flex items-center gap-2 min-w-0">
                    <Skeleton className="h-5 w-44 rounded" />
                    <Skeleton className="h-5 w-16 rounded-full shrink-0" />
                  </div>
                </div>

                <div className="flex flex-col items-end shrink-0">
                  <Skeleton className="h-2.5 w-8 rounded mb-1" />
                  <Skeleton className="h-5 w-24 rounded" />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 w-full pt-2 border-t border-border/60">
                <Skeleton className="h-4 w-24 rounded" />
                <Skeleton className="h-4 w-28 rounded" />
              </div>
            </div>

            <div className="px-4 py-3">
              <div className="grid grid-cols-3 gap-3 rounded-lg bg-secondary/40 px-4 py-2.5">
                <div className="space-y-1">
                  <Skeleton className="h-3.5 w-16 rounded" />
                  <Skeleton className="h-5 w-24 rounded" />
                </div>
                <div className="border-l-2 border-slate-300 dark:border-slate-600/80 pl-3 space-y-1">
                  <Skeleton className="h-3.5 w-16 rounded" />
                  <Skeleton className="h-5 w-24 rounded" />
                </div>
                <div className="border-l-2 border-slate-300 dark:border-slate-600/80 pl-3 space-y-1">
                  <Skeleton className="h-3.5 w-16 rounded" />
                  <Skeleton className="h-5 w-28 rounded" />
                </div>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
