"use client";

import get from "lodash/get";
import { METRIC_CONFIG, formatMetricWithUnit } from "./fuel-trends-config";

export function TrendsTooltip({ active, payload, unit, activeKeys, mode }) {
  if (!active || !payload || payload.length === 0) return null;
  const point = get(payload, "[0].payload");
  if (!point) return null;

  const visibleMetrics = METRIC_CONFIG.filter((m) => activeKeys.includes(m.key));

  return (
    <div className="rounded-lg border border-border bg-popover/95 px-3 py-2.5 text-xs shadow-md backdrop-blur-xs min-w-44">
      <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-1.5 mb-1.5">
        <span className="font-semibold text-foreground">{point.label}</span>
        {mode === "monthly" && point.refillCount > 0 && (
          <span className="text-[10px] text-muted-foreground tabular-nums">
            {point.refillCount} refill{point.refillCount > 1 ? "s" : ""}
          </span>
        )}
      </div>

      {mode === "refill" && point.stationName && (
        <p className="text-[10px] text-muted-foreground mb-1.5 truncate max-w-52">
          {point.stationName}
        </p>
      )}

      <div className="space-y-1">
        {visibleMetrics.map((metric) => {
          const val = get(point, metric.key, null);
          return (
            <div key={metric.key} className="flex items-center justify-between gap-4 tabular-nums">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className={`h-2 w-2 rounded-full shrink-0 ${metric.dotClass}`} />
                <span className="text-muted-foreground truncate">{metric.label}</span>
              </div>
              <span className="font-semibold text-foreground whitespace-nowrap">
                {val !== null && val !== undefined
                  ? formatMetricWithUnit(metric, val, unit)
                  : "—"}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
