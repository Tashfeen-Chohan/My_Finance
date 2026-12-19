"use client";

import { useState, useEffect } from "react";
import get from "lodash/get";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Layers, ChevronLeft, ChevronRight, Calendar, RotateCcw, Loader2 } from "lucide-react";
import { MonthlyComparisonSkeleton } from "./monthly-comparison-skeleton";

const formatCurrency = (val) => {
  if (val >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
  if (val >= 1000) return `${(val / 1000).toFixed(val >= 10000 ? 0 : 1)}k`;
  return Math.round(val).toLocaleString();
};

export function MonthlyComparisonCard({
  data,
  isLoading = false,
  isFetching = false,
  onPageChange,
}) {
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const [activeFilter, setActiveFilter] = useState("all"); // "all" | "fuel" | "maintenance"
  const [isAnimated, setIsAnimated] = useState(false);

  const months = get(data, "months", []);
  const pagination = get(data, "pagination", {});
  const pageKey = get(pagination, "page", 1);

  useEffect(() => {
    const timer = setTimeout(() => setIsAnimated(true), 50);
    return () => clearTimeout(timer);
  }, [pageKey, months.length, activeFilter]);

  if (isLoading) {
    return <MonthlyComparisonSkeleton />;
  }

  if (!data) {
    return null;
  }

  const handleFilterChange = (filter) => {
    setIsAnimated(false);
    setHoveredIndex(null);
    setActiveFilter(filter);
  };

  const handlePageChange = (nextPage) => {
    setHoveredIndex(null);
    onPageChange?.(nextPage);
  };

  const avgMonthly = get(data, `avgMonthlyCost.${activeFilter}`, 0);
  const maxSpend = get(data, `maxSpend.${activeFilter}`, 1);
  const effectiveMax = Math.max(maxSpend, avgMonthly) || 1;
  const showAvgLine = avgMonthly > 0;
  const avgPercent = showAvgLine
    ? Math.max(0, Math.min(100, (avgMonthly / effectiveMax) * 100))
    : 0;

  const totalMonths = get(pagination, "totalMonths", 0);
  const hoveredItem = hoveredIndex !== null ? months[hoveredIndex] : null;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="p-4 sm:p-5 pb-4 border-b border-border flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 space-y-0">
        <div>
          <CardTitle className="text-base font-semibold">Monthly Spending</CardTitle>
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
                PKR {avgMonthly.toLocaleString()}
              </span>
              {totalMonths > 0 && (
                <span className="text-muted-foreground"> ({totalMonths} mo)</span>
              )}
            </span>
          </CardDescription>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full lg:w-auto">
          <div className="inline-flex items-center rounded-lg bg-secondary p-1 text-xs self-start sm:self-auto shrink-0">
            {[
              { id: "all", label: "All" },
              { id: "fuel", label: "Fuel" },
              { id: "maintenance", label: "Service" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleFilterChange(tab.id)}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
                  activeFilter === tab.id
                    ? "bg-card text-foreground shadow-xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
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
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0 text-primary" />
                  ) : (
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-primary" />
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
        </div>
      </CardHeader>

      <CardContent
        className={`p-4 sm:p-5 space-y-4 transition-opacity duration-200 ${
          isFetching ? "opacity-65" : "opacity-100"
        }`}
      >
        {months.length === 0 ? (
          <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground">
            <div className="space-y-2">
              <Layers className="h-7 w-7 mx-auto text-muted-foreground/40" />
              <p>No monthly comparison data available for this vehicle.</p>
            </div>
          </div>
        ) : (
          <>
            {/* Legend & Active Readout */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
              <div className="flex items-center gap-4">
                {(activeFilter === "all" || activeFilter === "fuel") && (
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-teal-500" />
                    <span className="text-muted-foreground font-medium">Fuel</span>
                  </div>
                )}
                {(activeFilter === "all" || activeFilter === "maintenance") && (
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-sky-500 dark:bg-sky-400" />
                    <span className="text-muted-foreground font-medium">Maintenance</span>
                  </div>
                )}
              </div>

              <div className="h-12 sm:h-8 flex items-center text-xs tabular-nums">
                {hoveredItem ? (
                  <div className="w-full sm:w-auto grid grid-cols-2 sm:flex sm:items-center gap-x-2 sm:gap-x-3 gap-y-1 rounded-lg bg-secondary/60 px-2.5 py-1.5 text-[11px] sm:text-xs leading-4">
                    <span className="font-semibold text-foreground truncate">{hoveredItem.label}</span>
                    {activeFilter === "all" && (
                      <span className="text-foreground font-semibold text-right sm:text-left sm:order-last truncate">
                        Total: PKR {hoveredItem.total.toLocaleString()}
                      </span>
                    )}
                    {(activeFilter === "all" || activeFilter === "fuel") && (
                      <span className="text-teal-600 dark:text-teal-400 font-medium truncate">
                        Fuel: PKR {hoveredItem.fuel.toLocaleString()}
                      </span>
                    )}
                    {(activeFilter === "all" || activeFilter === "maintenance") && (
                      <span
                        className={`text-sky-600 dark:text-sky-400 font-medium truncate ${
                          activeFilter === "all" ? "text-right sm:text-left" : ""
                        }`}
                      >
                        Service: PKR {hoveredItem.maintenance.toLocaleString()}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="text-muted-foreground text-[11px]">Tap or hover a month to inspect</span>
                )}
              </div>
            </div>

            {/* Clean Chart Area */}
            <div className="relative pt-4">
              {/* Y-Axis Grid Lines */}
              <div className="absolute inset-x-0 top-6 bottom-11 pointer-events-none">
                {[1, 2 / 3, 1 / 3, 0].map((pct, i) => (
                  <div
                    key={i}
                    style={{ bottom: `${pct * 100}%` }}
                    className="absolute inset-x-0 h-0 flex items-center gap-1.5 sm:gap-2"
                  >
                    <span className="text-[10px] tabular-nums text-muted-foreground shrink-0 w-8 sm:w-9 text-right leading-none">
                      {formatCurrency(effectiveMax * pct)}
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
                    aria-label={`Average monthly spend: PKR ${avgMonthly.toLocaleString()}`}
                  >
                    <div className="w-full -translate-y-1/2 border-t-[1.5px] border-dashed border-amber-500/80 dark:border-amber-400/80" />
                    <span className="absolute right-0 bottom-1.5 rounded-md border border-amber-500/40 bg-card/95 px-1.5 py-0.5 text-[10px] font-semibold leading-none tabular-nums text-amber-600 shadow-xs backdrop-blur-xs dark:border-amber-400/40 dark:text-amber-400">
                      Avg: PKR {Math.round(avgMonthly).toLocaleString()}
                    </span>
                  </div>
                </div>
              )}

              {/* Bars */}
              <div
                className="relative grid gap-1 sm:gap-4 items-end h-60 sm:h-72 pl-9 sm:pl-11 pr-0.5"
                style={{
                  gridTemplateColumns: `repeat(${months.length || 1}, minmax(0, 1fr))`,
                }}
              >
                {months.map((item, index) => {
                  const isHovered = hoveredIndex === index;

                  const showFuel = activeFilter === "all" || activeFilter === "fuel";
                  const showMaint = activeFilter === "all" || activeFilter === "maintenance";
                  const barTotal =
                    activeFilter === "fuel"
                      ? item.fuel
                      : activeFilter === "maintenance"
                      ? item.maintenance
                      : item.total;
                  const barHeightPercent = Math.max(0, Math.min(100, (barTotal / effectiveMax) * 100));
                  const fuelSegmentPercent =
                    activeFilter === "all" && item.total > 0
                      ? (item.fuel / item.total) * 100
                      : activeFilter === "fuel" && item.fuel > 0
                      ? 100
                      : 0;
                  const maintSegmentPercent =
                    activeFilter === "all" && item.total > 0
                      ? (item.maintenance / item.total) * 100
                      : activeFilter === "maintenance" && item.maintenance > 0
                      ? 100
                      : 0;

                  return (
                    <div
                      key={item.key || index}
                      onPointerEnter={(e) => {
                        if (e.pointerType === "mouse") setHoveredIndex(index);
                      }}
                      onPointerLeave={(e) => {
                        if (e.pointerType === "mouse") setHoveredIndex(null);
                      }}
                      onClick={() => setHoveredIndex(isHovered ? null : index)}
                      className={`group relative flex flex-col items-center h-full justify-end rounded-lg transition-colors px-0.5 sm:px-1 pt-2 cursor-pointer ${
                        isHovered ? "bg-secondary/60" : "hover:bg-secondary/30"
                      }`}
                    >
                      <div className="flex items-end justify-center w-full flex-1 min-h-0 pb-2">
                        <div className="relative w-full h-full flex flex-col items-center justify-end overflow-hidden">
                          {barTotal > 0 ? (
                            <div
                              style={{
                                height: isAnimated ? `${barHeightPercent}%` : "0%",
                                minHeight: isAnimated ? "2px" : "0px",
                                transitionDelay: `${index * 40}ms`,
                              }}
                              className="w-full flex flex-col justify-end rounded-t-sm overflow-hidden transition-all duration-500 ease-out"
                            >
                              {showMaint && maintSegmentPercent > 0 && (
                                <div
                                  style={{ height: `${maintSegmentPercent}%` }}
                                  className={`w-full bg-sky-500/85 dark:bg-sky-400/85 ${
                                    showFuel && fuelSegmentPercent > 0 ? "border-b border-card/70" : ""
                                  }`}
                                />
                              )}
                              {showFuel && fuelSegmentPercent > 0 && (
                                <div
                                  style={{ height: `${fuelSegmentPercent}%` }}
                                  className="w-full bg-teal-500"
                                />
                              )}
                            </div>
                          ) : (
                            <div className="w-full h-0.5 rounded-t-sm bg-border" />
                          )}
                        </div>
                      </div>

                      <div className="h-9 w-full flex flex-col items-center justify-start pt-0.5 text-center min-w-0">
                        <span
                          className={`text-[11px] font-medium truncate max-w-full leading-tight transition-colors ${
                            isHovered ? "text-foreground font-semibold" : "text-muted-foreground"
                          }`}
                        >
                          {item.monthName}
                        </span>
                        <span
                          className={`text-[10px] sm:text-[11px] font-semibold tabular-nums leading-tight mt-0.5 truncate max-w-full ${
                            isHovered ? "text-foreground" : "text-foreground/85"
                          }`}
                        >
                          <span className="sm:hidden">{formatCurrency(barTotal)}</span>
                          <span className="hidden sm:inline">{Math.round(barTotal).toLocaleString()}</span>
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
