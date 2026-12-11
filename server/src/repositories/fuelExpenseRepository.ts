import mongoose from "mongoose";
import _ from "lodash";
import { createBaseRepository } from "./baseRepository";
import { FuelExpense, IFuelExpense } from "../models/FuelExpense";

export interface FuelStatsResult {
  totalCost: number;
  totalVolume: number;
  refillCount: number;
  avgEconomy: number;
  fullTankCyclesCount: number;
  costPerKm: number;
}

export interface FuelMonthlyItem {
  key: string;
  year: number;
  month: number;
  label: string;
  fullLabel: string;
  total: number;
  count: number;
}

export interface FuelMonthlyResult {
  months: FuelMonthlyItem[];
  avgMonthlyCost: number;
  maxSpend: number;
  pagination: {
    page: number;
    limit: number;
    totalMonths: number;
    totalPages: number;
    hasPrev: boolean;
    hasNext: boolean;
    rangeLabel: string;
  };
}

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

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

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
    const match = {
      userId: new mongoose.Types.ObjectId(userId),
      vehicleId: new mongoose.Types.ObjectId(vehicleId),
      isDeleted: false,
    };

    const monthlyRows = await FuelExpense.aggregate([
      { $match: match },
      {
        $group: {
          _id: {
            year: { $year: "$date" },
            month: { $month: "$date" },
          },
          total: { $sum: { $ifNull: ["$totalCost", 0] } },
          count: { $sum: 1 },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]);

    if (_.isEmpty(monthlyRows)) {
      return {
        months: [],
        avgMonthlyCost: 0,
        maxSpend: 1,
        pagination: {
          page: 1,
          limit,
          totalMonths: 0,
          totalPages: 1,
          hasPrev: false,
          hasNext: false,
          rangeLabel: "",
        },
      };
    }

    const now = new Date();
    const currentYear = now.getUTCFullYear();
    const currentMonth = now.getUTCMonth() + 1;
    const earliestYear = monthlyRows[0]._id.year;
    const earliestMonth = monthlyRows[0]._id.month;

    const totalMonths = Math.max(1, (currentYear - earliestYear) * 12 + (currentMonth - earliestMonth) + 1);
    const totalPages = Math.ceil(totalMonths / limit);
    const safePage = Math.min(page, totalPages);

    const completedRows = _.reject(
      monthlyRows,
      (r) => r._id.year === currentYear && r._id.month === currentMonth
    );
    const completedMonths = Math.max(0, totalMonths - 1);
    const totalCompletedSpend = _.sumBy(completedRows, "total");
    const avgMonthlyCost = completedMonths > 0 ? Math.round(totalCompletedSpend / completedMonths) : 0;

    const rowMap = _.keyBy(
      monthlyRows,
      (r) => `${r._id.year}-${String(r._id.month).padStart(2, "0")}`
    );

    const endOffset = (safePage - 1) * limit;
    const startOffset = Math.min(totalMonths - 1, endOffset + limit - 1);

    const months: FuelMonthlyItem[] = [];
    for (let i = startOffset; i >= endOffset; i--) {
      const d = new Date(Date.UTC(currentYear, currentMonth - 1 - i, 1));
      const year = d.getUTCFullYear();
      const monthNum = d.getUTCMonth() + 1;
      const key = `${year}-${String(monthNum).padStart(2, "0")}`;
      const label = MONTH_NAMES[d.getUTCMonth()];
      const fullLabel = `${label} '${String(year).slice(-2)}`;
      const entry = _.get(rowMap, key);

      months.push({
        key,
        year,
        month: monthNum,
        label,
        fullLabel,
        total: _.round(_.get(entry, "total", 0), 2),
        count: _.get(entry, "count", 0),
      });
    }

    const maxSpend = _.get(_.maxBy(months, "total"), "total", 0) || 1;
    const rangeLabel =
      months.length > 1
        ? `${months[0].fullLabel} – ${months[months.length - 1].fullLabel}`
        : _.get(months, "[0].fullLabel", "");

    return {
      months,
      avgMonthlyCost,
      maxSpend,
      pagination: {
        page: safePage,
        limit,
        totalMonths,
        totalPages,
        hasPrev: safePage < totalPages,
        hasNext: safePage > 1,
        rangeLabel,
      },
    };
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

    if (month === "this_month") {
      const now = new Date();
      filter.date = {
        $gte: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
        $lt: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)),
      };
    } else if (month === "last_3_months") {
      const now = new Date();
      filter.date = {
        $gte: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 2, 1)),
        $lt: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)),
      };
    } else if (month) {
      const [yearStr, monthStr] = month.split("-");
      const year = Number(yearStr);
      const monthIndex = Number(monthStr) - 1;
      filter.date = {
        $gte: new Date(Date.UTC(year, monthIndex, 1)),
        $lt: new Date(Date.UTC(year, monthIndex + 1, 1)),
      };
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
};
