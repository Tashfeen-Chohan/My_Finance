"use client";

import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown, ChevronLeft, ChevronRight, Calendar } from "lucide-react";
import {
  METRIC_CONFIG,
  ALL_METRIC_KEYS,
  MODE_OPTIONS,
  RANGE_OPTIONS,
  getMetricLabel,
} from "./fuel-trends-config";

const pillClass = (active) =>
  `px-2.5 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
    active
      ? "bg-card text-foreground shadow-xs font-semibold"
      : "text-muted-foreground hover:text-foreground"
  }`;

export function TrendsHeaderControls({ mode, range, onModeChange, onRangeChange }) {
  const currentYear = new Date().getFullYear();
  const [yearMenuOpen, setYearMenuOpen] = useState(false);
  const [yearPageEnd, setYearPageEnd] = useState(currentYear);

  const isYearRange = /^\d{4}$/.test(range);
  const yearOptions = Array.from({ length: 12 }, (_, idx) => yearPageEnd - 11 + idx);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* Monthly / Refills Mode Switcher */}
      <div className="inline-flex items-center rounded-lg bg-secondary p-1 text-xs shrink-0">
        {MODE_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onModeChange?.(opt.id)}
            className={pillClass(mode === opt.id)}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Period Range Selector: 3M, 6M, 1Y, Year Calendar Dropdown, All */}
      <div className="inline-flex items-center rounded-lg bg-secondary p-1 text-xs shrink-0">
        {RANGE_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onRangeChange?.(opt.id)}
            className={pillClass(range === opt.id)}
          >
            {opt.label}
          </button>
        ))}

        <DropdownMenu
          open={yearMenuOpen}
          onOpenChange={(open) => {
            setYearMenuOpen(open);
            if (open) {
              setYearPageEnd(
                isYearRange
                  ? Math.min(currentYear, Math.max(Number(range), currentYear - 11))
                  : currentYear
              );
            }
          }}
        >
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={`inline-flex items-center gap-1 ${pillClass(isYearRange)}`}
            >
              <Calendar className="h-3 w-3 opacity-70" />
              <span>{isYearRange ? range : "Year"}</span>
              <ChevronDown className="h-3 w-3 opacity-70" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 p-3">
            <div className="flex items-center justify-between mb-2">
              <button
                type="button"
                onClick={() => setYearPageEnd((y) => y - 12)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                aria-label="Previous years"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-semibold tabular-nums text-foreground">
                {yearOptions[0]} – {yearOptions[yearOptions.length - 1]}
              </span>
              <button
                type="button"
                onClick={() => setYearPageEnd((y) => Math.min(currentYear, y + 12))}
                disabled={yearPageEnd >= currentYear}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors cursor-pointer disabled:opacity-35 disabled:pointer-events-none"
                aria-label="Next years"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {yearOptions.map((yr) => {
                const yrStr = String(yr);
                const isSelected = range === yrStr;
                return (
                  <button
                    key={yrStr}
                    type="button"
                    disabled={yr > currentYear}
                    onClick={() => {
                      onRangeChange?.(yrStr);
                      setYearMenuOpen(false);
                    }}
                    className={`h-8 rounded-md text-xs tabular-nums transition-colors cursor-pointer disabled:opacity-35 disabled:pointer-events-none ${
                      isSelected
                        ? "bg-primary text-primary-foreground font-semibold"
                        : "hover:bg-secondary text-foreground font-medium"
                    }`}
                  >
                    {yrStr}
                  </button>
                );
              })}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        <button
          type="button"
          onClick={() => onRangeChange?.("all")}
          className={pillClass(range === "all")}
        >
          All
        </button>
      </div>
    </div>
  );
}

export function TrendsMetricToggles({ activeKeys, unit, onSelectAll, onToggle }) {
  const isAllActive = activeKeys.length === ALL_METRIC_KEYS.length;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onSelectAll}
        className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
          isAllActive
            ? "border-foreground/30 bg-secondary text-foreground font-semibold"
            : "border-border bg-background text-muted-foreground hover:text-foreground hover:bg-secondary/60"
        }`}
      >
        All
      </button>

      {METRIC_CONFIG.map((metric) => {
        const isActive = activeKeys.includes(metric.key);
        return (
          <button
            key={metric.key}
            type="button"
            onClick={() => onToggle?.(metric.key)}
            aria-pressed={isActive}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
              isActive
                ? metric.activeClass
                : "border-border bg-background text-muted-foreground hover:text-foreground hover:bg-secondary/60"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full shrink-0 ${
                isActive ? metric.dotClass : "bg-muted-foreground/40"
              }`}
            />
            <span>{getMetricLabel(metric, unit)}</span>
          </button>
        );
      })}
    </div>
  );
}
