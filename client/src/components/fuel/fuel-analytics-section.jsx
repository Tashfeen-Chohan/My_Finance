"use client";

import { useState, useRef, useEffect } from "react";
import { BarChart3, TrendingUp } from "lucide-react";
import { FuelMonthlyChart } from "@/components/fuel/fuel-monthly-chart";
import { FuelTrendsChart } from "@/components/fuel/fuel-trends-chart";
import { triggerHaptic } from "@/utils/haptics";

const CHART_TABS = [
  { id: "monthly", label: "Monthly Cost", icon: BarChart3 },
  { id: "trends", label: "Trends", icon: TrendingUp },
];

export function FuelAnalyticsSection({
  activeChart,
  onChartChange,
  monthlyData,
  monthlyLoading,
  monthlyFetching,
  onMonthlyPageChange,
  trendsData,
  trendsMode,
  trendsRange,
  onTrendsModeChange,
  onTrendsRangeChange,
  trendsLoading,
  trendsFetching,
}) {
  const [visible, setVisible] = useState(true);
  const frameRef = useRef(null);
  const activeIndex = activeChart === "trends" ? 1 : 0;

  useEffect(() => {
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, []);

  const handleSelect = (id) => {
    if (id === activeChart) return;
    triggerHaptic("light");
    setVisible(false);
    onChartChange?.(id);
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(() => setVisible(true));
  };

  const handleKeyDown = (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      handleSelect(activeChart === "monthly" ? "trends" : "monthly");
    }
  };

  return (
    <section className="space-y-3">
      {/* Interactive Segmented Chart Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div
          role="tablist"
          aria-label="Fuel analytics view"
          onKeyDown={handleKeyDown}
          className="relative grid grid-cols-2 w-full sm:w-auto sm:min-w-72 rounded-xl border border-border/80 bg-secondary/70 p-1 shadow-inner"
        >
          {/* Sliding Active Pill */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-card shadow-xs ring-1 ring-border/70 transition-transform duration-300 ease-out"
            style={{ transform: `translateX(${activeIndex * 100}%)` }}
          />

          {CHART_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeChart === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelect(tab.id)}
                className={`relative z-10 inline-flex items-center justify-center gap-1.5 h-9 sm:h-8 px-3.5 rounded-lg text-xs font-medium transition-colors duration-200 cursor-pointer whitespace-nowrap select-none ${
                  isActive
                    ? "text-foreground font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 transition-all duration-200 ${
                    isActive ? "text-teal-500 scale-110" : "text-muted-foreground"
                  }`}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <p className="hidden sm:block text-xs text-muted-foreground">
          {activeChart === "monthly"
            ? "Switch to Trends for price, cost/km, mileage & daily avg"
            : "Showing efficiency & cost trends over time"}
        </p>
      </div>

      {/* Single Shared Chart Slot */}
      <div
        role="tabpanel"
        className={`transition-all duration-300 ease-out ${
          visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1.5"
        }`}
      >
        {activeChart === "monthly" ? (
          <FuelMonthlyChart
            data={monthlyData}
            isLoading={monthlyLoading}
            isFetching={monthlyFetching}
            onPageChange={onMonthlyPageChange}
          />
        ) : (
          <FuelTrendsChart
            data={trendsData}
            mode={trendsMode}
            range={trendsRange}
            onModeChange={onTrendsModeChange}
            onRangeChange={onTrendsRangeChange}
            isLoading={trendsLoading}
            isFetching={trendsFetching}
          />
        )}
      </div>
    </section>
  );
}
