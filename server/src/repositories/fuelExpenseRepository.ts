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
};
