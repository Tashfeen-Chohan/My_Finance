import mongoose from "mongoose";
import _ from "lodash";
import { createBaseRepository, aggregateMonthlyExpenses, buildMonthDateFilter, MonthlyChartResult } from "./baseRepository";
import { FuelExpense, IFuelExpense } from "../models/FuelExpense";
import { Vehicle } from "../models/Vehicle";

export interface FuelStatsResult {
  totalCost: number;
  totalVolume: number;
  refillCount: number;
  avgEconomy: number;
  fullTankCyclesCount: number;
  costPerKm: number;
}

export type FuelMonthlyResult = MonthlyChartResult;

export interface FuelLogsQueryParams {
  userId: string;
  vehicleId: string;
  page: number;
  limit: number;
  search?: string;
  month?: string;
  sortBy: string;
  sortOrder: "asc" | "desc";
}

export interface FuelLogsResult {
  logs: Record<string, unknown>[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasMore: boolean;
  };
}

export type FuelTrendMode = "monthly" | "refill";
export type FuelTrendRange = "3m" | "6m" | "1y" | "all" | string;
export type FuelTrendMetricKey = "unitPrice" | "costPerKM" | "computedEconomy" | "dailyDistanceDriven";

export interface FuelTrendQueryParams {
  userId: string;
  vehicleId: string;
  mode: FuelTrendMode;
  range: FuelTrendRange;
}

export interface FuelTrendPoint {
  key: string;
  label: string;
  shortLabel: string;
  date?: string;
  stationName?: string;
  odometer?: number;
  refillCount?: number;
  isFullTank?: boolean;
  isLocked?: boolean;
  unitPrice: number | null;
  costPerKM: number | null;
  computedEconomy: number | null;
  dailyDistanceDriven: number | null;
}

export interface FuelTrendMetricSummary {
  avg: number | null;
  min: number | null;
  max: number | null;
  latest: number | null;
  count: number;
}

export interface FuelTrendsResult {
  mode: FuelTrendMode;
  range: FuelTrendRange;
  unit: string;
  points: FuelTrendPoint[];
  summary: Record<FuelTrendMetricKey, FuelTrendMetricSummary>;
}

const TREND_MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const TREND_METRIC_KEYS: FuelTrendMetricKey[] = [
  "unitPrice",
  "costPerKM",
  "computedEconomy",
  "dailyDistanceDriven",
];

const getTrendRangeDateFilter = (range: FuelTrendRange): Record<string, Date> | undefined => {
  if (range === "all") return undefined;

  if (/^\d{4}$/.test(range)) {
    const year = Number(range);
    return {
      $gte: new Date(Date.UTC(year, 0, 1)),
      $lt: new Date(Date.UTC(year + 1, 0, 1)),
    };
  }

  const now = new Date();
  const monthsBack = range === "3m" ? 2 : range === "6m" ? 5 : 11;
  return {
    $gte: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - monthsBack, 1)),
  };
};

const roundMetric = (key: FuelTrendMetricKey, value: number): number =>
  _.round(value, key === "dailyDistanceDriven" ? 1 : 2);

const positiveOrNull = (key: FuelTrendMetricKey, raw: unknown): number | null => {
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? roundMetric(key, num) : null;
};

const buildMetricSummary = (points: FuelTrendPoint[], key: FuelTrendMetricKey): FuelTrendMetricSummary => {
  const values = points.map((p) => p[key]).filter((v): v is number => v !== null);
  if (values.length === 0) {
    return { avg: null, min: null, max: null, latest: null, count: 0 };
  }
  return {
    avg: roundMetric(key, _.mean(values)),
    min: roundMetric(key, _.min(values) ?? 0),
    max: roundMetric(key, _.max(values) ?? 0),
    latest: values[values.length - 1],
    count: values.length,
  };
};

const baseRepo = createBaseRepository<IFuelExpense>(FuelExpense);

export const fuelExpenseRepository = {
  ...baseRepo,

  findByUserId: async (userId: string): Promise<IFuelExpense[]> => {
    return await FuelExpense.find({ userId, isDeleted: false }).sort({ date: -1, odometer: -1 });
  },

  findByVehicleId: async (vehicleId: string, userId: string): Promise<IFuelExpense[]> => {
    return await FuelExpense.find({ vehicleId, userId, isDeleted: false }).sort({ date: -1, odometer: -1 });
  },

  getLatestRefill: async (vehicleId: string, beforeDate?: Date, excludeId?: string): Promise<IFuelExpense | null> => {
    const filter: Record<string, unknown> = { vehicleId, isDeleted: false };
    if (beforeDate) {
      filter.date = { $lt: beforeDate };
    }
    if (excludeId) {
      filter._id = { $ne: excludeId };
    }
    return await FuelExpense.findOne(filter).sort({ odometer: -1 });
  },

  aggregateTotalFuelCost: async (userId: string, vehicleId: string, startDate?: Date, endDate?: Date): Promise<{ totalCost: number; totalVolume: number }> => {
    const match: Record<string, unknown> = {
      userId: new mongoose.Types.ObjectId(userId),
      vehicleId: new mongoose.Types.ObjectId(vehicleId),
      isDeleted: false,
    };

    if (startDate || endDate) {
      match.date = {};
      if (startDate) (match.date as Record<string, unknown>).$gte = startDate;
      if (endDate) (match.date as Record<string, unknown>).$lte = endDate;
    }

    const result = await FuelExpense.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          totalCost: { $sum: "$totalCost" },
          totalVolume: { $sum: "$quantity" },
        },
      },
    ]);

    return result[0] || { totalCost: 0, totalVolume: 0 };
  },

  aggregateFuelStats: async (userId: string, vehicleId: string): Promise<FuelStatsResult> => {
    const match = {
      userId: new mongoose.Types.ObjectId(userId),
      vehicleId: new mongoose.Types.ObjectId(vehicleId),
      isDeleted: false,
    };

    const [row] = await FuelExpense.aggregate([
      { $match: match },
      {
        $project: {
          totalCost: 1,
          quantity: 1,
          computedEconomy: 1,
          costPerKM: 1,
        },
      },
      {
        $group: {
          _id: null,
          totalCost: { $sum: { $ifNull: ["$totalCost", 0] } },
          totalVolume: { $sum: { $ifNull: ["$quantity", 0] } },
          refillCount: { $sum: 1 },
          economySum: {
            $sum: { $cond: [{ $gt: ["$computedEconomy", 0] }, "$computedEconomy", 0] },
          },
          fullTankCyclesCount: {
            $sum: { $cond: [{ $gt: ["$computedEconomy", 0] }, 1, 0] },
          },
          costPerKmSum: {
            $sum: { $cond: [{ $gt: ["$costPerKM", 0] }, "$costPerKM", 0] },
          },
          costPerKmCount: {
            $sum: { $cond: [{ $gt: ["$costPerKM", 0] }, 1, 0] },
          },
        },
      },
    ]);

    const fullTankCyclesCount = _.get(row, "fullTankCyclesCount", 0);
    const costPerKmCount = _.get(row, "costPerKmCount", 0);

    return {
      totalCost: _.round(_.get(row, "totalCost", 0), 2),
      totalVolume: _.round(_.get(row, "totalVolume", 0), 2),
      refillCount: _.get(row, "refillCount", 0),
      avgEconomy: fullTankCyclesCount > 0 ? _.round(_.get(row, "economySum", 0) / fullTankCyclesCount, 2) : 0,
      fullTankCyclesCount,
      costPerKm: costPerKmCount > 0 ? _.round(_.get(row, "costPerKmSum", 0) / costPerKmCount, 2) : 0,
    };
  },

  aggregateMonthlyFuel: async (userId: string, vehicleId: string, page: number, limit: number): Promise<FuelMonthlyResult> => {
    return await aggregateMonthlyExpenses(FuelExpense, userId, vehicleId, "totalCost", page, limit);
  },

  findPaginatedFuelLogs: async ({
    userId,
    vehicleId,
    page,
    limit,
    search,
    month,
    sortBy,
    sortOrder,
  }: FuelLogsQueryParams): Promise<FuelLogsResult> => {
    const filter: Record<string, unknown> = {
      userId: new mongoose.Types.ObjectId(userId),
      vehicleId: new mongoose.Types.ObjectId(vehicleId),
      isDeleted: false,
    };

    const dateFilter = buildMonthDateFilter(month);
    if (dateFilter) {
      filter.date = dateFilter;
    }

    if (search) {
      const regex = new RegExp(_.escapeRegExp(search), "i");
      filter.$or = [{ stationName: regex }, { notes: regex }];
    }

    const sortDir = sortOrder === "asc" ? 1 : -1;
    const sort: Record<string, 1 | -1> = { [sortBy]: sortDir, _id: sortDir };
    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      FuelExpense.find(filter)
        .select(
          "_id vehicleId date odometer distanceTraveled quantity unitPrice totalCost isFullTank computedEconomy costPerKM dailyDistanceDriven isLocked stationName notes createdAt"
        )
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      FuelExpense.countDocuments(filter),
    ]);

    return {
      logs,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
        hasMore: skip + logs.length < total,
      },
    };
  },

  findFuelTrends: async ({
    userId,
    vehicleId,
    mode,
    range,
  }: FuelTrendQueryParams): Promise<FuelTrendsResult> => {
    const match: Record<string, unknown> = {
      userId: new mongoose.Types.ObjectId(userId),
      vehicleId: new mongoose.Types.ObjectId(vehicleId),
      isDeleted: false,
    };

    const dateFilter = getTrendRangeDateFilter(range);
    if (dateFilter) {
      match.date = dateFilter;
    }

    const vehicle = await Vehicle.findById(vehicleId).select("mileageUnit").lean();
    const unit = _.get(vehicle, "mileageUnit", "km");

    const emptySummary = _.fromPairs(
      TREND_METRIC_KEYS.map((key) => [key, { avg: null, min: null, max: null, latest: null, count: 0 }])
    ) as Record<FuelTrendMetricKey, FuelTrendMetricSummary>;

    let points: FuelTrendPoint[] = [];
    let summary: Record<FuelTrendMetricKey, FuelTrendMetricSummary> = emptySummary;

    if (mode === "monthly") {
      const monthlyAgg = await FuelExpense.aggregate([
        { $match: match },
        {
          $group: {
            _id: {
              year: { $year: "$date" },
              month: { $month: "$date" },
            },
            refillCount: { $sum: 1 },
            unitPriceSum: { $sum: { $cond: [{ $gt: ["$unitPrice", 0] }, "$unitPrice", 0] } },
            unitPriceCount: { $sum: { $cond: [{ $gt: ["$unitPrice", 0] }, 1, 0] } },
            costPerKmSum: { $sum: { $cond: [{ $gt: ["$costPerKM", 0] }, "$costPerKM", 0] } },
            costPerKmCount: { $sum: { $cond: [{ $gt: ["$costPerKM", 0] }, 1, 0] } },
            economySum: { $sum: { $cond: [{ $gt: ["$computedEconomy", 0] }, "$computedEconomy", 0] } },
            economyCount: { $sum: { $cond: [{ $gt: ["$computedEconomy", 0] }, 1, 0] } },
            dailySum: { $sum: { $cond: [{ $gt: ["$dailyDistanceDriven", 0] }, "$dailyDistanceDriven", 0] } },
            dailyCount: { $sum: { $cond: [{ $gt: ["$dailyDistanceDriven", 0] }, 1, 0] } },
          },
        },
        { $sort: { "_id.year": 1, "_id.month": 1 } },
      ]);

      points = monthlyAgg.map((row) => {
        const year = Number(row._id.year);
        const month = Number(row._id.month);
        const key = `${year}-${String(month).padStart(2, "0")}`;
        const monthName = TREND_MONTH_NAMES[month - 1];
        const avgOrNull = (metricKey: FuelTrendMetricKey, sum: number, count: number): number | null =>
          count > 0 ? roundMetric(metricKey, sum / count) : null;

        return {
          key,
          label: `${monthName} '${String(year).slice(-2)}`,
          shortLabel: monthName,
          refillCount: Number(row.refillCount || 0),
          unitPrice: avgOrNull("unitPrice", row.unitPriceSum, row.unitPriceCount),
          costPerKM: avgOrNull("costPerKM", row.costPerKmSum, row.costPerKmCount),
          computedEconomy: avgOrNull("computedEconomy", row.economySum, row.economyCount),
          dailyDistanceDriven: avgOrNull("dailyDistanceDriven", row.dailySum, row.dailyCount),
        };
      });

      const monthlyFieldMap: Record<FuelTrendMetricKey, { sum: string; count: string }> = {
        unitPrice: { sum: "unitPriceSum", count: "unitPriceCount" },
        costPerKM: { sum: "costPerKmSum", count: "costPerKmCount" },
        computedEconomy: { sum: "economySum", count: "economyCount" },
        dailyDistanceDriven: { sum: "dailySum", count: "dailyCount" },
      };

      summary =
        points.length > 0
          ? (_.fromPairs(
              TREND_METRIC_KEYS.map((key) => {
                const base = buildMetricSummary(points, key);
                const { sum: sumField, count: countField } = monthlyFieldMap[key];
                const totalSum = _.sumBy(monthlyAgg, (row) => Number(_.get(row, sumField, 0)));
                const totalCount = _.sumBy(monthlyAgg, (row) => Number(_.get(row, countField, 0)));
                return [
                  key,
                  {
                    ...base,
                    avg: totalCount > 0 ? roundMetric(key, totalSum / totalCount) : null,
                    count: totalCount,
                  },
                ];
              })
            ) as Record<FuelTrendMetricKey, FuelTrendMetricSummary>)
          : emptySummary;
    } else {
      const docs = await FuelExpense.find(match)
        .select("date odometer unitPrice costPerKM computedEconomy dailyDistanceDriven stationName isFullTank isLocked")
        .sort({ date: 1, odometer: 1 })
        .lean();

      points = docs.map((doc) => {
        const d = new Date(doc.date);
        const day = d.getUTCDate();
        const monthName = TREND_MONTH_NAMES[d.getUTCMonth()];
        const yearShort = String(d.getUTCFullYear()).slice(-2);

        return {
          key: String(doc._id),
          date: d.toISOString(),
          label: `${monthName} ${day} '${yearShort}`,
          shortLabel: `${day} ${monthName}`,
          stationName: _.get(doc, "stationName", ""),
          odometer: Number(_.get(doc, "odometer", 0)),
          isFullTank: Boolean(doc.isFullTank),
          isLocked: Boolean(doc.isLocked),
          unitPrice: positiveOrNull("unitPrice", doc.unitPrice),
          costPerKM: positiveOrNull("costPerKM", doc.costPerKM),
          computedEconomy: positiveOrNull("computedEconomy", doc.computedEconomy),
          dailyDistanceDriven: positiveOrNull("dailyDistanceDriven", doc.dailyDistanceDriven),
        };
      });

      summary =
        points.length > 0
          ? (_.fromPairs(
              TREND_METRIC_KEYS.map((key) => [key, buildMetricSummary(points, key)])
            ) as Record<FuelTrendMetricKey, FuelTrendMetricSummary>)
          : emptySummary;
    }

    return { mode, range, unit, points, summary };
  },
};
