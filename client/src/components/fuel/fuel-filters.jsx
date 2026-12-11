"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Search,
  SlidersHorizontal,
  Calendar,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const CALENDAR_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function FuelFilters({
  searchQuery,
  onSearchChange,
  monthFilter = "",
  onMonthChange,
  sortField = "date",
  onSortFieldChange,
  sortOrder = "desc",
  onSortOrderChange,
}) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonthIdx = now.getMonth();

  const resolvePickerYear = (val) =>
    val && val.includes("-") ? Number(val.split("-")[0]) || currentYear : currentYear;

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarYear, setCalendarYear] = useState(() => resolvePickerYear(monthFilter));
  const calendarRef = useRef(null);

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

  const monthLabel = (() => {
    if (!monthFilter) return "All Months";
    if (monthFilter === "this_month") return "This Month";
    if (monthFilter === "last_3_months") return "Last 3 Months";
    const [y, m] = monthFilter.split("-").map(Number);
    return new Date(y, (m || 1) - 1, 1).toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    });
  })();

  const isDateSort = sortField === "date";
  const descLabel = isDateSort ? "Newest First" : "High to Low";
  const ascLabel = isDateSort ? "Oldest First" : "Low to High";

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-border bg-card p-3.5 sm:p-4">
      <div className="relative flex-1 max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search gas station or notes..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-10 pr-9 bg-background border-border rounded-xl"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-2.5">
        {/* Monthly Filter Popover */}
        <div ref={calendarRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setCalendarOpen((prev) => {
                const next = !prev;
                if (next) {
                  setCalendarYear(resolvePickerYear(monthFilter));
                }
                return next;
              });
            }}
            aria-expanded={calendarOpen}
            className="flex h-12 min-h-[48px] w-full sm:w-40 touch-manipulation items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:ring-2 focus:ring-ring focus:outline-none cursor-pointer"
          >
            <span className="flex items-center gap-1.5 truncate">
              <Calendar className="h-3.5 w-3.5 text-teal-500 shrink-0" />
              <span className="truncate">{monthLabel}</span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 opacity-50 transition-transform duration-200 ${
                calendarOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {calendarOpen && (
            <div className="absolute left-0 top-full mt-1.5 z-50 w-[252px] rounded-xl border border-border bg-popover text-popover-foreground p-3 shadow-xl">
              <div className="space-y-1.5 mb-2.5 pb-2.5 border-b border-border/60">
                <button
                  type="button"
                  onClick={() => {
                    onMonthChange?.("");
                    setCalendarOpen(false);
                  }}
                  className={`w-full h-8 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    !monthFilter
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "bg-secondary/60 text-foreground hover:bg-secondary"
                  }`}
                >
                  All Months
                </button>

                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { value: "this_month", label: "This Month" },
                    { value: "last_3_months", label: "Last 3 Months" },
                  ].map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => {
                        onMonthChange?.(preset.value);
                        setCalendarOpen(false);
                      }}
                      className={`h-8 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        monthFilter === preset.value
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "bg-secondary/60 text-foreground hover:bg-secondary"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between mb-2">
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
                  const isSelected = monthFilter === value;
                  const isCurrentMonth = calendarYear === currentYear && idx === currentMonthIdx;
                  const isFuture =
                    calendarYear > currentYear || (calendarYear === currentYear && idx > currentMonthIdx);
                  return (
                    <button
                      key={value}
                      type="button"
                      disabled={isFuture}
                      onClick={() => {
                        onMonthChange?.(value);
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

        {/* Dynamic Context-Aware Sort Order Dropdown */}
        <Select value={sortOrder} onValueChange={onSortOrderChange}>
          <SelectTrigger className="w-full sm:w-36 sm:order-3 bg-background border-border rounded-xl text-xs">
            <div className="flex items-center gap-1.5 truncate">
              {sortOrder === "asc" ? (
                <ArrowUp className="h-3.5 w-3.5 text-primary shrink-0" />
              ) : (
                <ArrowDown className="h-3.5 w-3.5 text-primary shrink-0" />
              )}
              <SelectValue placeholder="Order" />
            </div>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="desc">{descLabel}</SelectItem>
            <SelectItem value="asc">{ascLabel}</SelectItem>
          </SelectContent>
        </Select>

        {/* Sort Field Options Dropdown */}
        <Select value={sortField} onValueChange={onSortFieldChange}>
          <SelectTrigger className="col-span-2 sm:col-span-1 sm:order-2 w-full sm:w-48 bg-background border-border rounded-xl text-xs">
            <div className="flex items-center gap-1.5 truncate">
              <SlidersHorizontal className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <SelectValue placeholder="Sort By" />
            </div>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="date">Date</SelectItem>
            <SelectItem value="totalCost">Total Cost (PKR)</SelectItem>
            <SelectItem value="unitPrice">Price / Liter (PKR/L)</SelectItem>
            <SelectItem value="quantity">Fuel Volume (Liters)</SelectItem>
            <SelectItem value="distanceTraveled">Distance Traveled (km)</SelectItem>
            <SelectItem value="dailyDistanceDriven">Daily Distance (km/day)</SelectItem>
            <SelectItem value="computedEconomy">Fuel Economy (km/L)</SelectItem>
            <SelectItem value="costPerKM">Cost / Distance (PKR/km)</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
