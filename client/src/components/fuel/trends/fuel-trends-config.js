import get from "lodash/get";

export const METRIC_CONFIG = [
  {
    key: "unitPrice",
    label: "Unit Price",
    color: "#f59e0b",
    dotClass: "bg-amber-500",
    activeClass: "border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    formatValue: (val) => `PKR ${Number(val).toLocaleString(undefined, { maximumFractionDigits: 2 })}`,
    formatShort: (val) => Number(val).toLocaleString(undefined, { maximumFractionDigits: 1 }),
    unitSuffix: (unit) => `PKR/${unit === "miles" ? "gal" : "L"}`,
  },
  {
    key: "costPerKM",
    label: "Cost / km",
    color: "#f43f5e",
    dotClass: "bg-rose-500",
    activeClass: "border-rose-500/50 bg-rose-500/10 text-rose-700 dark:text-rose-300",
    formatValue: (val) => `PKR ${Number(val).toLocaleString(undefined, { maximumFractionDigits: 2 })}`,
    formatShort: (val) => Number(val).toLocaleString(undefined, { maximumFractionDigits: 1 }),
    unitSuffix: (unit) => `PKR/${unit}`,
  },
  {
    key: "computedEconomy",
    label: "Avg Mileage",
    color: "#14b8a6",
    dotClass: "bg-teal-500",
    activeClass: "border-teal-500/50 bg-teal-500/10 text-teal-700 dark:text-teal-300",
    formatValue: (val) => Number(val).toLocaleString(undefined, { maximumFractionDigits: 2 }),
    formatShort: (val) => Number(val).toLocaleString(undefined, { maximumFractionDigits: 1 }),
    unitSuffix: (unit) => `${unit}/${unit === "miles" ? "gal" : "L"}`,
  },
  {
    key: "dailyDistanceDriven",
    label: "Daily Avg",
    color: "#0ea5e9",
    dotClass: "bg-sky-500",
    activeClass: "border-sky-500/50 bg-sky-500/10 text-sky-700 dark:text-sky-300",
    formatValue: (val) => Number(val).toLocaleString(undefined, { maximumFractionDigits: 1 }),
    formatShort: (val) => Number(val).toLocaleString(undefined, { maximumFractionDigits: 0 }),
    unitSuffix: (unit) => `${unit}/day`,
  },
];

export const ALL_METRIC_KEYS = METRIC_CONFIG.map((m) => m.key);

export const MODE_OPTIONS = [
  { id: "monthly", label: "Monthly" },
  { id: "refill", label: "Refills" },
];

export const RANGE_OPTIONS = [
  { id: "3m", label: "3M" },
  { id: "6m", label: "6M" },
  { id: "1y", label: "1Y" },
];

export const getMetricLabel = (metric, unit) =>
  metric.key === "costPerKM" ? `Cost / ${unit}` : metric.label;

export const getMetricUnitTag = (metric, unit) => {
  if (metric.key === "unitPrice") return `/${unit === "miles" ? "gal" : "L"}`;
  if (metric.key === "costPerKM") return `/${unit}`;
  return metric.unitSuffix(unit);
};

export const formatMetricWithUnit = (metric, val, unit) => {
  const tag = getMetricUnitTag(metric, unit);
  return tag.startsWith("/")
    ? `${metric.formatValue(val)}${tag}`
    : `${metric.formatValue(val)} ${tag}`;
};

export const getMetricDomain = (min, max) => {
  if (min === null || max === null || !Number.isFinite(min) || !Number.isFinite(max)) {
    return ["auto", "auto"];
  }
  if (min === max) {
    const pad = Math.max(1, Math.abs(min) * 0.15);
    return [Math.max(0, Number((min - pad).toFixed(2))), Number((max + pad).toFixed(2))];
  }
  const pad = (max - min) * 0.15;
  return [Math.max(0, Number((min - pad).toFixed(2))), Number((max + pad).toFixed(2))];
};

export const buildPageDomains = (points, activeKeys, singleAvg) => {
  const isSingleSelected = activeKeys.length === 1;
  const domains = {};

  METRIC_CONFIG.forEach(({ key }) => {
    const vals = points
      .map((p) => get(p, key, null))
      .filter((v) => v !== null && v !== undefined && Number.isFinite(v));

    if (isSingleSelected && activeKeys[0] === key && singleAvg !== null) {
      vals.push(singleAvg);
    }

    domains[key] =
      vals.length > 0 ? getMetricDomain(Math.min(...vals), Math.max(...vals)) : ["auto", "auto"];
  });

  return domains;
};
