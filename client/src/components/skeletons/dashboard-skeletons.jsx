"use client";

import { Skeleton } from "@/components/ui/skeleton";

function DashboardListSkeleton({ count, hasRightSubtext = false, hideLeftSubtextOnMobile = false }) {
  return (
    <div className="divide-y divide-border">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex items-center justify-between px-5 py-3.5 gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-4 w-28 sm:w-44 max-w-full rounded" />
              <Skeleton
                className={`h-3 w-20 sm:w-28 rounded ${hideLeftSubtextOnMobile ? "hidden sm:block" : ""}`}
              />
            </div>
          </div>

          <div className="shrink-0 flex flex-col items-end">
            <Skeleton className={hasRightSubtext ? "h-3.5 sm:h-4 w-20 sm:w-24 rounded" : "h-4 w-20 rounded"} />
            {hasRightSubtext && <Skeleton className="h-3 w-16 rounded mt-1" />}
          </div>
        </div>
      ))}
    </div>
  );
}

export function DashboardRemindersSkeleton({ count = 4 }) {
  return <DashboardListSkeleton count={count} hasRightSubtext hideLeftSubtextOnMobile />;
}

export function DashboardRecentActivitySkeleton({ count = 5 }) {
  return <DashboardListSkeleton count={count} />;
}
