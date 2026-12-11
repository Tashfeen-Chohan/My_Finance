"use client";

import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Fuel, ChevronLeft, ChevronRight, Calendar, RotateCcw, Loader2 } from "lucide-react";
import { FuelMonthlyChartSkeleton } from "@/components/skeletons";

export function FuelMonthlyChart({ data, isLoading = false, isFetching = false, onPageChange }) {
  if (isLoading) {
    return <FuelMonthlyChartSkeleton />;
  }

  if (!data) {
    return null;
  }

  const { months, avgMonthlyCost, maxSpend, pagination } = data;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="p-4 sm:p-5 pb-4 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5 space-y-0">
        <div>
          <CardTitle className="text-base font-semibold">Monthly Fuel Cost</CardTitle>
          <CardDescription className="text-xs mt-0.5">
            Avg. monthly:{" "}
            <span className="font-semibold text-foreground tabular-nums">
              PKR {avgMonthlyCost.toLocaleString()}
            </span>
            {pagination.totalMonths > 0 && (
              <span className="text-muted-foreground"> ({pagination.totalMonths} mo)</span>
            )}
          </CardDescription>
        </div>

        {months.length > 0 && (
          <div className="flex items-center gap-2 w-full sm:w-auto">
            {pagination.page > 1 && (
              <button
                type="button"
                onClick={() => onPageChange?.(1)}
                disabled={isFetching}
                className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-border bg-background hover:bg-secondary px-2.5 h-8 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer disabled:opacity-40 shrink-0"
                title="Jump to latest months"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Latest</span>
              </button>
            )}

            <div className="flex flex-1 sm:flex-initial items-center justify-between gap-1 rounded-xl bg-secondary p-1 border border-border/60">
              <button
                type="button"
                onClick={() => onPageChange?.(pagination.page + 1)}
                disabled={!pagination.hasPrev || isFetching}
                aria-label="Older months"
                title="Older months"
                className="inline-flex items-center justify-center gap-1 h-7 px-2 sm:px-2.5 rounded-lg text-xs font-medium bg-card text-foreground shadow-xs hover:bg-background transition-all cursor-pointer disabled:opacity-35 disabled:pointer-events-none disabled:shadow-none"
              >
                <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
                <span className="sm:hidden">Older</span>
              </button>

              <div className="flex items-center justify-center gap-1.5 px-2.5 text-xs font-medium text-foreground tabular-nums min-w-0">
                {isFetching ? (
                  <Loader2 className="h-3.5 w-3.5 text-teal-500 animate-spin shrink-0" />
                ) : (
                  <Calendar className="h-3.5 w-3.5 text-teal-500 shrink-0" />
                )}
                <span className="truncate">{pagination.rangeLabel}</span>
                {pagination.totalPages > 1 && (
                  <span className="rounded-md bg-background/80 px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground shrink-0">
                    {pagination.page}/{pagination.totalPages}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => onPageChange?.(pagination.page - 1)}
                disabled={!pagination.hasNext || isFetching}
                aria-label="Newer months"
                title="Newer months"
                className="inline-flex items-center justify-center gap-1 h-7 px-2 sm:px-2.5 rounded-lg text-xs font-medium bg-card text-foreground shadow-xs hover:bg-background transition-all cursor-pointer disabled:opacity-35 disabled:pointer-events-none disabled:shadow-none"
              >
                <span className="sm:hidden">Newer</span>
                <ChevronRight className="h-3.5 w-3.5 shrink-0" />
              </button>
            </div>
          </div>
        )}
      </CardHeader>

      <CardContent className={`p-5 transition-opacity duration-200 ${isFetching ? "opacity-65" : "opacity-100"}`}>
        {months.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground p-6">
            <Fuel className="h-7 w-7 text-muted-foreground/40 mb-2" />
            <p className="font-medium text-foreground">No fuel expenses logged</p>
            <p className="text-xs text-muted-foreground max-w-xs mt-1">
              Logged fuel refills will populate your monthly trend here.
            </p>
          </div>
        ) : (
          <div>
            <div className="flex h-52 items-end gap-3 sm:gap-6 pt-6 pb-2 px-1 border-b border-border">
              {months.map((m) => {
                const heightPercent = m.total > 0 ? Math.max(10, Math.round((m.total / maxSpend) * 100)) : 4;
                return (
                  <div key={m.key} className="group relative flex-1 flex flex-col items-center h-full justify-end">
                    <div className="absolute -top-9 opacity-0 group-hover:opacity-100 transition-opacity bg-popover text-popover-foreground text-xs font-medium tabular-nums px-2.5 py-1 rounded-md shadow-sm pointer-events-none z-10 whitespace-nowrap border border-border">
                      {m.fullLabel}: PKR {m.total.toLocaleString()} ({m.count})
                    </div>

                    <div
                      style={{ height: `${heightPercent}%` }}
                      className={`w-full rounded-t-lg transition-all duration-300 ${
                        m.total > 0
                          ? "bg-teal-500 group-hover:bg-teal-400"
                          : "bg-border/60"
                      }`}
                    />
                  </div>
                );
              })}
            </div>

            <div className="flex justify-between gap-2 sm:gap-6 pt-3 px-1">
              {months.map((m) => {
                const compactVal =
                  m.total >= 1000
                    ? `${(m.total / 1000).toFixed(m.total >= 10000 ? 0 : 1)}k`
                    : Math.round(m.total).toLocaleString();
                return (
                  <div key={m.key} className="flex-1 text-center min-w-0">
                    <p className="text-[11px] sm:text-xs font-medium text-muted-foreground">
                      <span className="sm:hidden">{m.label}</span>
                      <span className="hidden sm:inline">{m.fullLabel}</span>
                    </p>
                    <p className="text-[10px] sm:text-[11px] font-semibold tabular-nums text-foreground mt-0.5 truncate">
                      <span className="sm:hidden">{compactVal}</span>
                      <span className="hidden sm:inline">{Math.round(m.total).toLocaleString()}</span>
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
