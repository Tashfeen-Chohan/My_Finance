"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useVehicleOdometerLogs, useDefaultVehicle } from "@/hooks/use-vehicles-query";
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Fuel,
  History,
  LayoutGrid,
  Smartphone,
  Wrench,
} from "lucide-react";

function SnapshotSkeletonRows({ count = 4 }) {
  return Array.from({ length: count }, (_, idx) => (
    <div
      key={`skeleton-${idx}`}
      className="relative grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1 sm:gap-x-3 sm:gap-y-0.5 rounded-xl border border-border/60 bg-card/70 px-3.5 py-2.5"
    >
      <Skeleton className="absolute -left-[18px] top-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full ring-4 ring-background" />
      <Skeleton className="col-start-1 row-start-1 h-5 w-24" />
      <Skeleton className="col-start-2 row-start-1 justify-self-end sm:row-span-2 shrink-0 h-5 w-16 sm:h-6 sm:w-20 rounded-full" />
      <Skeleton className="col-span-2 row-start-2 sm:col-span-1 sm:col-start-1 sm:row-start-2 h-4 w-44" />
    </div>
  ));
}

const CALENDAR_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const SOURCE_META = {
  widget: {
    label: "Widget",
    Icon: Smartphone,
    dotClass: "bg-teal-500",
    badgeClass: "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/25",
  },
  web: {
    label: "App",
    Icon: LayoutGrid,
    dotClass: "bg-blue-500",
    badgeClass: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/25",
  },
  fuel: {
    label: "Fuel",
    Icon: Fuel,
    dotClass: "bg-emerald-500",
    badgeClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25",
  },
  maintenance: {
    label: "Maintenance",
    Icon: Wrench,
    dotClass: "bg-sky-500",
    badgeClass: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/25",
  },
  cron: {
    label: "Monthly Cron",
    Icon: Clock,
    dotClass: "bg-slate-400",
    badgeClass: "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/25",
  },
};

export function OdometerHistoryDialog({ open, onOpenChange }) {
  const [selectedMonth, setSelectedMonth] = useState(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarYear, setCalendarYear] = useState(() => new Date().getFullYear());
  const calendarRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const loadMoreRef = useRef(null);

  const { defaultVehicle, defaultVehicleId: vehicleId } = useDefaultVehicle();
  const unit = defaultVehicle?.mileageUnit || "km";

  useEffect(() => {
    if (!calendarOpen) return;
    const handlePointerDown = (e) => {
      if (calendarRef.current && !calendarRef.current.contains(e.target)) {
        setCalendarOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [calendarOpen]);

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonthIdx = now.getMonth();
  const [selectedYear, selectedMonthNum] = selectedMonth ? selectedMonth.split("-").map(Number) : [null, null];
  const selectedMonthLabel = selectedMonth
    ? new Date(selectedYear, (selectedMonthNum || 1) - 1, 1).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      })
    : "All Months";

  const {
    data,
    isLoading,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useVehicleOdometerLogs(vehicleId, selectedMonth, open);

  const logs = data?.pages?.flatMap((page) => page.logs || []) || [];
  const totalCount = data?.pages?.[0]?.total ?? logs.length;

  useEffect(() => {
    const sentinel = loadMoreRef.current;
    const root = scrollContainerRef.current;
    if (!open || !sentinel || !root || !hasNextPage) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { root, rootMargin: "60px", threshold: 0 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [open, hasNextPage, isFetchingNextPage, fetchNextPage, logs.length]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg p-0 overflow-visible">
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-border/60">
          <DialogTitle className="flex items-center gap-2 text-base">
            <div className="h-7 w-7 rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center">
              <History className="h-4 w-4" />
            </div>
            <span>Odometer Snapshot History</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            {defaultVehicle?.name ? `${defaultVehicle.name} • ` : ""}
            Read-only chronological snapshots from Fuel, Maintenance, Widget, and Cron.
          </DialogDescription>
        </DialogHeader>

        {/* Month Filter + Snapshot Count Strip */}
        <div className="px-5 pt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-border/70 bg-secondary/30 px-3.5 py-2.5 flex flex-col justify-between">
            <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground mb-1">
              Month Filter
            </div>
            <div ref={calendarRef} className="relative">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setCalendarOpen((prev) => {
                    const next = !prev;
                    if (next) setCalendarYear(selectedYear || currentYear);
                    return next;
                  });
                }}
                className="h-8 w-full justify-between gap-2 text-xs font-medium bg-background"
              >
                <span className="flex items-center gap-1.5 truncate">
                  <Calendar className="h-3.5 w-3.5 text-teal-500 shrink-0" />
                  <span className="truncate">{selectedMonthLabel}</span>
                </span>
                <ChevronDown className={`h-3.5 w-3.5 opacity-50 shrink-0 transition-transform ${calendarOpen ? "rotate-180" : ""}`} />
              </Button>

              {calendarOpen && (
                <div className="absolute left-0 top-full mt-1.5 z-50 w-[248px] rounded-xl border border-border bg-popover text-popover-foreground p-3 shadow-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMonth(null);
                      setCalendarOpen(false);
                    }}
                    className={`w-full h-7 mb-2 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      !selectedMonth
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "bg-secondary/60 text-foreground hover:bg-accent"
                    }`}
                  >
                    All Months
                  </button>
                  <div className="flex items-center justify-between mb-2.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => setCalendarYear((y) => y - 1)}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="text-xs font-semibold text-foreground">{calendarYear}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      disabled={calendarYear >= currentYear}
                      onClick={() => setCalendarYear((y) => Math.min(currentYear, y + 1))}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {CALENDAR_MONTHS.map((label, idx) => {
                      const value = `${calendarYear}-${String(idx + 1).padStart(2, "0")}`;
                      const isSelected = selectedMonth === value;
                      const isCurrentMonth = calendarYear === currentYear && idx === currentMonthIdx;
                      const isFuture =
                        calendarYear > currentYear || (calendarYear === currentYear && idx > currentMonthIdx);
                      return (
                        <button
                          key={value}
                          type="button"
                          disabled={isFuture}
                          onClick={() => {
                            setSelectedMonth(value);
                            setCalendarOpen(false);
                          }}
                          className={`h-8 rounded-md text-xs font-medium transition-colors ${
                            isSelected
                              ? "bg-primary text-primary-foreground shadow-sm"
                              : isCurrentMonth
                                ? "border border-teal-500/50 text-foreground hover:bg-accent"
                                : "text-foreground hover:bg-accent"
                          } ${isFuture ? "opacity-35 cursor-not-allowed hover:bg-transparent" : "cursor-pointer"}`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-border/70 bg-secondary/30 px-3.5 py-2.5 flex flex-col justify-center">
            <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Recorded Snapshots
            </div>
            <div className="text-base font-bold tabular-nums text-teal-600 dark:text-teal-400 mt-1">
              {isLoading ? (
                <Skeleton className="h-5 w-20 mt-0.5" />
              ) : (
                `${totalCount} ${totalCount === 1 ? "entry" : "entries"}`
              )}
            </div>
          </div>
        </div>

        {/* Timeline List */}
        <div
          ref={scrollContainerRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            if (el.scrollHeight - el.scrollTop - el.clientHeight < 80 && hasNextPage && !isFetchingNextPage) {
              fetchNextPage();
            }
          }}
          className="px-5 pb-5 pt-2 max-h-[340px] overflow-y-auto"
        >
          {isLoading ? (
            <div className="relative pl-5 space-y-2.5 before:absolute before:left-[7px] before:top-3 before:bottom-3 before:w-px before:bg-border/80">
              <SnapshotSkeletonRows count={5} />
            </div>
          ) : logs.length === 0 ? (
            <div className="py-10 text-center space-y-1.5">
              <p className="text-sm font-medium text-foreground">
                {selectedMonth ? `No snapshots for ${selectedMonthLabel}` : "No snapshots yet"}
              </p>
              <p className="text-xs text-muted-foreground">
                Updates from Fuel, Maintenance, Widget, or App will appear here.
              </p>
            </div>
          ) : (
            <div className="relative pl-5 space-y-2.5 before:absolute before:left-[7px] before:top-3 before:bottom-3 before:w-px before:bg-border/80">
              {logs.map((log) => {
                const meta = SOURCE_META[log.source] || SOURCE_META.web;
                const SourceIcon = meta.Icon;

                return (
                  <div
                    key={log._id}
                    className="relative grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1 sm:gap-x-3 sm:gap-y-0.5 rounded-xl border border-border/60 bg-card/70 hover:bg-secondary/35 px-3.5 py-2.5 transition-colors"
                  >
                    {/* Timeline Node Dot */}
                    <span
                      className={`absolute -left-[18px] top-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full ring-4 ring-background ${meta.dotClass}`}
                    />

                    <div className="col-start-1 row-start-1 min-w-0 font-bold text-sm tabular-nums text-foreground">
                      {Number(log.odometer).toLocaleString()} {unit}
                    </div>

                    <Badge
                      variant="outline"
                      className={`col-start-2 row-start-1 justify-self-end sm:row-span-2 shrink-0 rounded-full px-2 py-0.5 h-5 gap-1 text-[10px] sm:px-2.5 sm:py-1 sm:h-6 sm:gap-1.5 sm:text-[11px] font-semibold tracking-tight shadow-xs ${meta.badgeClass}`}
                    >
                      <SourceIcon className="h-2.5 w-2.5 sm:h-3 sm:w-3 shrink-0" />
                      <span>{meta.label}</span>
                    </Badge>

                    <div className="col-span-2 row-start-2 sm:col-span-1 sm:col-start-1 sm:row-start-2 text-[11px] text-muted-foreground">
                      {new Date(log.recordedAt).toLocaleString("en-US", {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: true,
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Auto-pagination sentinel */}
              <div ref={loadMoreRef} className="space-y-2.5 pt-0.5 min-h-4">
                {isFetchingNextPage && <SnapshotSkeletonRows count={5} />}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
