"use client";

import get from "lodash/get";
import { METRIC_CONFIG, getMetricLabel, getMetricUnitTag } from "./fuel-trends-config";

export function TrendsSummaryCards({ summary, activeKeys, unit, onIsolate }) {
  const isSingleSelected = activeKeys.length === 1;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
      {METRIC_CONFIG.map((metric) => {
        const stats = get(summary, metric.key, {});
        const avg = get(stats, "avg", null);
        const min = get(stats, "min", null);
        const max = get(stats, "max", null);
        const isIsolated = isSingleSelected && activeKeys[0] === metric.key;
        const displayLabel = getMetricLabel(metric, unit);

        return (
          <button
            key={metric.key}
            type="button"
            onClick={() => onIsolate?.(metric.key)}
            title={isIsolated ? "Show all metrics" : `Show only ${displayLabel}`}
            className={`text-left rounded-xl border px-3 py-2.5 transition-colors cursor-pointer ${
              isIsolated
                ? metric.activeClass
                : "border-border bg-secondary/30 hover:bg-secondary/60"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground truncate">
                <span className={`h-2 w-2 rounded-full shrink-0 ${metric.dotClass}`} />
                <span className="truncate">{displayLabel}</span>
              </span>
              <span className="text-[10px] text-muted-foreground shrink-0">
                {isIsolated ? "Solo" : "Avg"}
              </span>
            </div>
            <p className="mt-1 text-sm font-bold tabular-nums text-foreground truncate">
              {avg !== null ? metric.formatValue(avg) : "—"}
              {avg !== null && (
                <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                  {getMetricUnitTag(metric, unit)}
                </span>
              )}
            </p>
            <p className="text-[10px] tabular-nums text-muted-foreground mt-0.5 truncate">
              {min !== null && max !== null
                ? `${metric.formatShort(min)} – ${metric.formatShort(max)}`
                : "No locked cycles"}
            </p>
          </button>
        );
      })}
    </div>
  );
}
