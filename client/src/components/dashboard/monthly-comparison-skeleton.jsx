"use client";

import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function MonthlyComparisonSkeleton() {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="p-4 sm:p-5 pb-4 border-b border-border flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 space-y-0">
        <div className="min-w-0">
          <Skeleton className="h-6 w-40 rounded" />
          <Skeleton className="h-4 w-48 max-w-full rounded mt-1" />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full lg:w-auto">
          <Skeleton className="h-[34px] w-44 rounded-lg shrink-0" />
          <Skeleton className="h-[38px] w-full sm:w-56 rounded-xl shrink-0" />
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex gap-4">
            <Skeleton className="h-4 w-14 rounded" />
            <Skeleton className="h-4 w-24 rounded" />
          </div>
          <Skeleton className="h-7 w-44 rounded-lg" />
        </div>

        <div className="relative pt-4">
          {/* Y-Axis Grid Lines */}
          <div className="absolute inset-x-0 top-6 bottom-11 flex flex-col justify-between pointer-events-none">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center w-full gap-1.5 sm:gap-2">
                <Skeleton className="h-2.5 w-8 sm:w-9 shrink-0 rounded" />
                <div className="w-full border-b border-border/50" />
              </div>
            ))}
          </div>

          {/* Paired Bars */}
          <div className="relative grid grid-cols-6 gap-1 sm:gap-4 items-end h-60 sm:h-72 pl-9 sm:pl-11 pr-0.5">
            {[45, 75, 35, 90, 60, 80].map((heightPct, i) => (
              <div key={i} className="flex flex-col items-center h-full justify-end px-1 pt-2">
                <div className="flex items-end justify-center gap-1 sm:gap-1.5 w-full flex-1 pb-2">
                  <Skeleton style={{ height: `${heightPct}%` }} className="flex-1 rounded-t-sm" />
                  <Skeleton
                    style={{ height: `${Math.max(18, heightPct - 25)}%` }}
                    className="flex-1 rounded-t-sm"
                  />
                </div>
                <div className="h-9 flex flex-col items-center justify-start pt-0.5 w-full">
                  <Skeleton className="h-3.5 w-7 sm:w-9 rounded" />
                  <Skeleton className="h-3 w-8 sm:w-12 rounded mt-1" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
