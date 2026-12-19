"use client";

import { useState, useMemo } from "react";
import get from "lodash/get";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { FuelTrendsChartSkeleton } from "@/components/skeletons";
import { TrendingUp, Loader2 } from "lucide-react";
import {
  METRIC_CONFIG,
  ALL_METRIC_KEYS,
  getMetricLabel,
  buildPageDomains,
} from "./trends/fuel-trends-config";
import { TrendsHeaderControls, TrendsMetricToggles } from "./trends/trends-controls";
import { TrendsTooltip } from "./trends/trends-tooltip";
import { TrendsSummaryCards } from "./trends/trends-summary-cards";

export function FuelTrendsChart({
  data,
  mode,
  range,
  onModeChange,
  onRangeChange,
  isLoading = false,
  isFetching = false,
}) {
  const [activeKeys, setActiveKeys] = useState(ALL_METRIC_KEYS);

  const points = useMemo(() => get(data, "points", []), [data]);
  const summary = get(data, "summary", {});
  const unit = get(data, "unit", "km");

  const isSingleSelected = activeKeys.length === 1;
  const singleMetric = isSingleSelected
    ? METRIC_CONFIG.find((m) => m.key === activeKeys[0])
    : null;
  const singleAvg = singleMetric ? get(summary, `${singleMetric.key}.avg`, null) : null;
  const pageDomains = buildPageDomains(points, activeKeys, singleAvg);

  const hasVisibleData = useMemo(
    () => points.some((p) => activeKeys.some((k) => get(p, k, null) !== null)),
    [points, activeKeys]
  );

  if (isLoading) return <FuelTrendsChartSkeleton />;
  if (!data) return null;

  const handleToggleMetric = (key) => {
    setActiveKeys((prev) => {
      if (prev.includes(key)) {
        return prev.length === 1 ? prev : prev.filter((k) => k !== key);
      }
      return [...prev, key];
    });
  };

  const handleIsolateMetric = (key) => {
    setActiveKeys((prev) => (prev.length === 1 && prev[0] === key ? ALL_METRIC_KEYS : [key]));
  };

  const activeMetrics = METRIC_CONFIG.filter((m) => activeKeys.includes(m.key));

  return (
    <Card className="overflow-hidden">
      <CardHeader className="p-4 sm:p-5 pb-4 border-b border-border flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 space-y-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <CardTitle className="text-base font-semibold">Fuel Efficiency & Price Trends</CardTitle>
            {isFetching && <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-500 shrink-0" />}
          </div>
          {isSingleSelected && singleMetric ? (
            <CardDescription className="text-xs mt-0.5 sm:hidden">
              {`${getMetricLabel(singleMetric, unit)} in ${singleMetric.unitSuffix(unit)}${
                singleAvg !== null ? ` • Avg: ${singleMetric.formatValue(singleAvg)}` : ""
              }`}
            </CardDescription>
          ) : (
            <CardDescription className="text-xs mt-0.5">
              Independent scale per metric
              <span className="hidden sm:inline"> — hover or tap for exact values</span>
            </CardDescription>
          )}
        </div>

        <TrendsHeaderControls
          mode={mode}
          range={range}
          onModeChange={onModeChange}
          onRangeChange={onRangeChange}
        />
      </CardHeader>

      <CardContent
        className={`p-4 sm:p-5 space-y-4 transition-opacity duration-200 ${
          isFetching ? "opacity-65" : "opacity-100"
        }`}
      >
        <TrendsMetricToggles
          activeKeys={activeKeys}
          unit={unit}
          onSelectAll={() => setActiveKeys(ALL_METRIC_KEYS)}
          onToggle={handleToggleMetric}
        />

        {points.length === 0 || !hasVisibleData ? (
          <div className="flex h-64 sm:h-72 flex-col items-center justify-center rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground p-6">
            <TrendingUp className="h-7 w-7 text-muted-foreground/40 mb-2" />
            <p className="font-medium text-foreground">No trend data for this selection</p>
            <p className="text-xs text-muted-foreground max-w-xs mt-1">
              Log consecutive full-tank refills to populate mileage and cost per {unit} trends.
            </p>
          </div>
        ) : (
          <div className="h-64 sm:h-80 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={points}
                margin={{ top: 14, right: 12, left: isSingleSelected ? 0 : 12, bottom: 4 }}
              >
                <CartesianGrid
                  yAxisId={activeKeys[0]}
                  strokeDasharray="3 3"
                  stroke="currentColor"
                  className="text-border/70"
                  vertical={false}
                />

                <XAxis
                  dataKey="shortLabel"
                  tick={{ fontSize: 11, fill: "currentColor" }}
                  className="text-muted-foreground"
                  tickLine={false}
                  axisLine={false}
                  minTickGap={24}
                />

                {activeMetrics.map((metric) => (
                  <YAxis
                    key={metric.key}
                    yAxisId={metric.key}
                    hide={!isSingleSelected}
                    domain={get(pageDomains, metric.key, ["auto", "auto"])}
                    tickFormatter={(val) => metric.formatShort(val)}
                    tick={{ fontSize: 11, fill: "currentColor" }}
                    className="text-muted-foreground"
                    tickLine={false}
                    axisLine={false}
                    width={isSingleSelected ? 48 : 0}
                  />
                ))}

                <Tooltip
                  content={<TrendsTooltip unit={unit} activeKeys={activeKeys} mode={mode} />}
                  cursor={{ stroke: "currentColor", strokeOpacity: 0.2, strokeDasharray: "4 4" }}
                />

                {isSingleSelected && singleMetric && singleAvg !== null && (
                  <ReferenceLine
                    yAxisId={singleMetric.key}
                    y={singleAvg}
                    stroke={singleMetric.color}
                    strokeDasharray="5 4"
                    strokeOpacity={0.85}
                    label={{
                      value: `Avg ${singleMetric.formatShort(singleAvg)}`,
                      position: "insideTopRight",
                      fill: singleMetric.color,
                      fontSize: 10,
                      fontWeight: 600,
                    }}
                  />
                )}

                {activeMetrics.map((metric) => (
                  <Line
                    key={metric.key}
                    yAxisId={metric.key}
                    type="monotone"
                    dataKey={metric.key}
                    name={metric.label}
                    stroke={metric.color}
                    strokeWidth={2}
                    connectNulls
                    dot={{
                      r: points.length > 24 ? 2.5 : 3,
                      fill: metric.color,
                      strokeWidth: 0,
                    }}
                    activeDot={{ r: 5, fill: metric.color, strokeWidth: 2, stroke: "var(--card)" }}
                    isAnimationActive={points.length <= 40}
                    animationDuration={400}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        <TrendsSummaryCards
          summary={summary}
          activeKeys={activeKeys}
          unit={unit}
          onIsolate={handleIsolateMetric}
        />
      </CardContent>
    </Card>
  );
}
