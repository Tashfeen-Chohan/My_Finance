"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function StatValueSkeleton({ className }) {
  return <Skeleton className={cn("h-7 w-20 rounded-md mt-1", className)} />;
}

export function BadgeSkeleton({ className }) {
  return <Skeleton className={cn("h-5 w-16 rounded-full", className)} />;
}

export function KpiCardSkeleton({ className }) {
  return (
    <Card className={cn("bg-card border-border", className)}>
      <CardContent className="p-4 sm:p-5 flex flex-row items-center justify-between gap-4 sm:flex-col sm:items-stretch sm:gap-3">
        <div className="flex items-center gap-3 sm:justify-between sm:gap-2 min-w-0">
          <Skeleton className="h-10 w-10 sm:h-8 sm:w-8 shrink-0 rounded-xl sm:rounded-lg sm:order-2" />
          <Skeleton className="h-3.5 w-24 rounded sm:order-1" />
        </div>
        <div className="space-y-1.5 text-right sm:text-left">
          <Skeleton className="h-6 sm:h-7 w-28 rounded-md ml-auto sm:ml-0" />
          <Skeleton className="hidden sm:block h-3 w-20 rounded" />
        </div>
      </CardContent>
    </Card>
  );
}

export function KpiCardsSkeleton({ count = 4, className }) {
  return (
    <div className={cn("grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4", className)}>
      {Array.from({ length: count }).map((_, i) => (
        <KpiCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function CardItemSkeleton({ className }) {
  return (
    <div className={cn("p-4 sm:p-5 rounded-xl border-2 border-slate-200 dark:border-slate-700/90 bg-card space-y-3", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
          <div className="space-y-2 flex-1 max-w-sm">
            <Skeleton className="h-4 w-3/4 rounded" />
            <Skeleton className="h-3 w-1/2 rounded" />
          </div>
        </div>
        <Skeleton className="h-7 w-24 rounded-lg shrink-0" />
      </div>
      <div className="flex items-center justify-between gap-2 pt-1">
        <Skeleton className="h-6 w-24 rounded-lg" />
        <Skeleton className="h-6 w-28 rounded-lg" />
      </div>
    </div>
  );
}

export function MonthlyChartSkeleton() {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="p-4 sm:p-5 pb-4 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5 space-y-0">
        <div className="min-w-0">
          <Skeleton className="h-6 w-40 rounded" />
          <Skeleton className="h-4 w-44 max-w-full rounded mt-0.5" />
        </div>

        <Skeleton className="h-[38px] w-full sm:w-56 rounded-xl shrink-0" />
      </CardHeader>

      <CardContent className="p-5">
        <div className="relative pt-4">
          {/* Y-Axis Horizontal Grid Lines */}
          <div className="absolute inset-x-0 top-4 bottom-0 flex flex-col justify-between pointer-events-none">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center w-full gap-1.5 sm:gap-2">
                <Skeleton className="h-2.5 w-8 sm:w-9 shrink-0 rounded" />
                <div className="w-full border-b border-border/50" />
              </div>
            ))}
          </div>

          <div className="relative flex h-52 items-end gap-3 sm:gap-6 pl-10 sm:pl-12 pr-1">
            {[40, 65, 30, 85, 50, 75].map((heightPct, idx) => (
              <div key={idx} className="flex-1 min-w-0 flex flex-col items-center h-full justify-end">
                <Skeleton style={{ height: `${heightPct}%` }} className="w-full rounded-t-lg" />
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-between gap-2 sm:gap-6 pt-3 pl-10 sm:pl-12 pr-1">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="flex-1 min-w-0 flex flex-col items-center">
              <Skeleton className="h-4 w-8 sm:w-12 max-w-full rounded" />
              <Skeleton className="h-3.5 w-10 sm:w-14 max-w-full rounded mt-0.5" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

