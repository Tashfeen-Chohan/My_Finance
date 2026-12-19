"use client";

import { useState } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { ChevronLeft, ChevronRight, Calendar, RotateCcw, Loader2 } from "lucide-react";

const formatAxisCurrency = (val) => {
  if (val >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
  if (val >= 1000) return `${(val / 1000).toFixed(val >= 10000 ? 0 : 1)}k`;
  return Math.round(val).toLocaleString();
};

export function MonthlySpendChart({
  title,
  emptyTitle,
  emptyDescription,
  emptyIcon,
  barClassName,
  accentClassName = "text-teal-500",
  skeleton,
  data,
  isLoading = false,
  isFetching = false,
  onPageChange,
}) {
  const [hoveredIndex, setHoveredIndex] = useState(null);

  if (isLoading) {
    return skeleton;
  }

  if (!data) {
    return null;
  }

  const { months, avgMonthlyCost, maxSpend, pagination } = data;
  const effectiveMax = Math.max(maxSpend, avgMonthlyCost) || 1;
  const showAvgLine = avgMonthlyCost > 0;
  const avgPercent = showAvgLine
    ? Math.max(0, Math.min(100, (avgMonthlyCost / effectiveMax) * 100))
    : 0;
  const hoveredItem = hoveredIndex !== null ? months[hoveredIndex] : null;

  const handlePageChange = (nextPage) => {
    setHoveredIndex(null);
    onPageChange?.(nextPage);
  };

  return (
    <Card className="overflow-hidden">
      <CardHeader className="p-4 sm:p-5 pb-4 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5 space-y-0">
        <div>
          <CardTitle className="text-base font-semibold">{title}</CardTitle>
          <CardDescription className="text-xs mt-0.5 flex items-center gap-1.5 flex-wrap">
            {showAvgLine && (
              <span
                aria-hidden="true"
                className="inline-block w-3.5 border-t-2 border-dashed border-amber-500 dark:border-amber-400"
              />
            )}
            <span>
              Avg. monthly:{" "}
              <span className="font-semibold text-foreground tabular-nums">
                PKR {avgMonthlyCost.toLocaleString()}
              </span>
              {pagination.totalMonths > 0 && (
                <span className="text-muted-foreground"> ({pagination.totalMonths} mo)</span>
              )}
            </span>
          </CardDescription>
        </div>

        {months.length > 0 && (
          <div className="flex items-center gap-2 w-full sm:w-auto">
            {pagination.page > 1 && (
              <button
                type="button"
                onClick={() => handlePageChange(1)}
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
                onClick={() => handlePageChange(pagination.page + 1)}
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
                  <Loader2 className={`h-3.5 w-3.5 animate-spin shrink-0 ${accentClassName}`} />
                ) : (
                  <Calendar className={`h-3.5 w-3.5 shrink-0 ${accentClassName}`} />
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
                onClick={() => handlePageChange(pagination.page - 1)}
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

      <CardContent className={`p-4 sm:p-5 space-y-4 transition-opacity duration-200 ${isFetching ? "opacity-65" : "opacity-100"}`}>
        {months.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground p-6">
            {emptyIcon}
            <p className="font-medium text-foreground">{emptyTitle}</p>
            <p className="text-xs text-muted-foreground max-w-xs mt-1">{emptyDescription}</p>
          </div>
        ) : (
          <>
            {/* Active Readout */}
            <div className="h-8 flex items-center justify-between sm:justify-end text-xs tabular-nums">
              {hoveredItem ? (
                <div className="w-full sm:w-auto flex items-center justify-between sm:justify-start gap-2.5 sm:gap-3 rounded-lg bg-secondary/60 px-2.5 py-1.5 text-[11px] sm:text-xs leading-4">
                  <span className="font-semibold text-foreground truncate">{hoveredItem.fullLabel}</span>
                  <span className={`${accentClassName} font-medium truncate`}>
                    PKR {hoveredItem.total.toLocaleString()} ({hoveredItem.count})
                  </span>
                </div>
              ) : (
                <span className="text-muted-foreground text-[11px]">Tap or hover a month to inspect</span>
              )}
            </div>

            <div className="relative pt-4">
              {/* Y-Axis Horizontal Grid Lines */}
              <div className="absolute inset-x-0 top-6 bottom-11 pointer-events-none">
                {[1, 2 / 3, 1 / 3, 0].map((pct, i) => (
                  <div
                    key={i}
                    style={{ bottom: `${pct * 100}%` }}
                    className="absolute inset-x-0 h-0 flex items-center gap-1.5 sm:gap-2"
                  >
                    <span className="text-[10px] tabular-nums text-muted-foreground shrink-0 w-8 sm:w-9 text-right leading-none">
                      {formatAxisCurrency(effectiveMax * pct)}
                    </span>
                    <div className="w-full border-t border-border/60" />
                  </div>
                ))}
              </div>

              {/* Dotted Average Line */}
              {showAvgLine && (
                <div className="absolute left-9 sm:left-11 right-0.5 top-6 bottom-11 pointer-events-none z-10">
                  <div
                    style={{ bottom: `${avgPercent}%` }}
                    className="absolute inset-x-0 h-0"
                    aria-label={`Average monthly cost: PKR ${avgMonthlyCost.toLocaleString()}`}
                  >
                    <div className="w-full -translate-y-1/2 border-t-[1.5px] border-dashed border-amber-500/80 dark:border-amber-400/80" />
                    <span className="absolute right-0 bottom-1.5 rounded-md border border-amber-500/40 bg-card/95 px-1.5 py-0.5 text-[10px] font-semibold leading-none tabular-nums text-amber-600 shadow-xs backdrop-blur-xs dark:border-amber-400/40 dark:text-amber-400">
                      Avg: PKR {Math.round(avgMonthlyCost).toLocaleString()}
                    </span>
                  </div>
                </div>
              )}

              {/* Bars */}
              <div
                className="relative grid gap-1.5 sm:gap-4 items-end h-60 sm:h-72 pl-9 sm:pl-11 pr-0.5"
                style={{
                  gridTemplateColumns: `repeat(${months.length || 1}, minmax(0, 1fr))`,
                }}
              >
                {months.map((m, index) => {
                  const heightPercent = Math.max(0, Math.min(100, (m.total / effectiveMax) * 100));
                  const isHovered = hoveredIndex === index;

                  return (
                    <div
                      key={m.key || index}
                      onPointerEnter={(e) => {
                        if (e.pointerType === "mouse") setHoveredIndex(index);
                      }}
                      onPointerLeave={(e) => {
                        if (e.pointerType === "mouse") setHoveredIndex(null);
                      }}
                      onClick={() => setHoveredIndex(isHovered ? null : index)}
                      className={`group relative flex flex-col items-center h-full justify-end rounded-lg transition-colors px-1 sm:px-2 pt-2 cursor-pointer ${
                        isHovered ? "bg-secondary/60" : "hover:bg-secondary/30"
                      }`}
                    >
                      <div className="flex items-end justify-center w-full flex-1 min-h-0 pb-2">
                        {m.total > 0 ? (
                          <div
                            style={{ height: `${heightPercent}%`, minHeight: "2px" }}
                            className={`w-full rounded-t-lg transition-all duration-300 ${barClassName}`}
                          />
                        ) : (
                          <div className="w-full h-0.5 rounded-t-lg bg-border/60" />
                        )}
                      </div>

                      <div className="h-9 w-full flex flex-col items-center justify-start pt-0.5 text-center min-w-0">
                        <span
                          className={`text-[11px] sm:text-xs font-medium truncate max-w-full leading-tight transition-colors ${
                            isHovered ? "text-foreground font-semibold" : "text-muted-foreground"
                          }`}
                        >
                          <span className="sm:hidden">{m.label}</span>
                          <span className="hidden sm:inline">{m.fullLabel}</span>
                        </span>
                        <span
                          className={`text-[10px] sm:text-[11px] font-semibold tabular-nums leading-tight mt-0.5 truncate max-w-full ${
                            isHovered ? "text-foreground" : "text-foreground/85"
                          }`}
                        >
                          <span className="sm:hidden">{formatAxisCurrency(m.total)}</span>
                          <span className="hidden sm:inline">{Math.round(m.total).toLocaleString()}</span>
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
