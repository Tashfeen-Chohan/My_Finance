"use client";

import React, { useEffect, useRef, useState } from "react";
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

const CALENDAR_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const resolvePickerYear = (val, fallbackYear) =>
  val && val.includes("-") ? Number(val.split("-")[0]) || fallbackYear : fallbackYear;

export function MonthFilterPopover({
  value = "",
  onChange,
  iconClassName = "text-teal-500",
  triggerClassName = "w-full sm:w-40",
  popoverAlignClassName = "left-0",
}) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonthIdx = now.getMonth();

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarYear, setCalendarYear] = useState(() => resolvePickerYear(value, currentYear));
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
    if (!value) return "All Months";
    if (value === "this_month") return "This Month";
    if (value === "last_3_months") return "Last 3 Months";
    const [y, m] = value.split("-").map(Number);
    return new Date(y, (m || 1) - 1, 1).toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
    });
  })();

  return (
    <div ref={calendarRef} className="relative min-w-0 w-full sm:w-auto">
      <button
        type="button"
        onClick={() => {
          setCalendarOpen((prev) => {
            const next = !prev;
            if (next) {
              setCalendarYear(resolvePickerYear(value, currentYear));
            }
            return next;
          });
        }}
        aria-expanded={calendarOpen}
        className={`flex h-12 min-h-[48px] touch-manipulation items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:ring-2 focus:ring-ring focus:outline-none cursor-pointer ${triggerClassName}`}
      >
        <span className="flex items-center gap-1.5 truncate">
          <Calendar className={`h-3.5 w-3.5 shrink-0 ${iconClassName}`} />
          <span className="truncate">{monthLabel}</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 opacity-50 transition-transform duration-200 ${
            calendarOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {calendarOpen && (
        <div
          className={`absolute ${popoverAlignClassName} top-full mt-1.5 z-50 w-[252px] rounded-xl border border-border bg-popover text-popover-foreground p-3 shadow-xl`}
        >
          <div className="space-y-1.5 mb-2.5 pb-2.5 border-b border-border/60">
            <button
              type="button"
              onClick={() => {
                onChange?.("");
                setCalendarOpen(false);
              }}
              className={`w-full h-8 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                !value
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-secondary/60 text-foreground hover:bg-secondary"
              }`}
            >
              All Months
            </button>

            <div className="grid grid-cols-2 gap-1.5">
              {[
                { val: "this_month", label: "This Month" },
                { val: "last_3_months", label: "Last 3 Months" },
              ].map((preset) => (
                <button
                  key={preset.val}
                  type="button"
                  onClick={() => {
                    onChange?.(preset.val);
                    setCalendarOpen(false);
                  }}
                  className={`h-8 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    value === preset.val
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
              const monthVal = `${calendarYear}-${String(idx + 1).padStart(2, "0")}`;
              const isSelected = value === monthVal;
              const isCurrentMonth = calendarYear === currentYear && idx === currentMonthIdx;
              const isFuture =
                calendarYear > currentYear || (calendarYear === currentYear && idx > currentMonthIdx);
              return (
                <button
                  key={monthVal}
                  type="button"
                  disabled={isFuture}
                  onClick={() => {
                    onChange?.(monthVal);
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
  );
}
