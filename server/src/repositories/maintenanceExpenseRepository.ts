import mongoose from "mongoose";
import _ from "lodash";
import { createBaseRepository, aggregateMonthlyExpenses, buildMonthDateFilter, MonthlyChartResult } from "./baseRepository";
import { MaintenanceExpense, IMaintenanceExpense } from "../models/MaintenanceExpense";
import { Vehicle } from "../models/Vehicle";

export interface MaintenanceStatsResult {
  totalCost: number;
  totalCount: number;
  oilChangesCount: number;
  servicesCount: number;
  costPerKm: number;
}

export interface MaintenanceLogsQueryParams {
  userId: string;
  vehicleId: string;
  page: number;
  limit: number;
  search?: string;
  category?: string;
  month?: string;
  sortBy: string;
  sortOrder: "asc" | "desc";
}

export interface MaintenanceLogsResult {
  logs: Record<string, unknown>[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasMore: boolean;
  };
}

const baseRepo = createBaseRepository<IMaintenanceExpense>(MaintenanceExpense);

export const maintenanceExpenseRepository = {
  ...baseRepo,

  findAllForUser: async (userId: string): Promise<IMaintenanceExpense[]> => {
    return await MaintenanceExpense.find({ userId, isDeleted: false }).sort({ date: -1 });
  },

  findByVehicleId: async (vehicleId: string, userId: string): Promise<IMaintenanceExpense[]> => {
    return await MaintenanceExpense.find({ vehicleId, userId, isDeleted: false }).sort({ date: -1 });
  },

  getUpcomingServices: async (userId: string, vehicleId: string): Promise<Record<string, unknown>[]> => {
    const query = {
      userId,
      vehicleId,
      isDeleted: false,
      $or: [
        { nextServiceOdometer: { $exists: true, $ne: null, $gt: 0 } },
        { nextServiceOdometerMin: { $exists: true, $ne: null, $gt: 0 } },
        { nextServiceOdometerMax: { $exists: true, $ne: null, $gt: 0 } },
        { nextOilChangeOdometer: { $exists: true, $ne: null, $gt: 0 } },
        { nextOilChangeOdometerMin: { $exists: true, $ne: null, $gt: 0 } },
        { nextOilChangeOdometerMax: { $exists: true, $ne: null, $gt: 0 } },
      ],
    };

    const [items, vehicle] = await Promise.all([
      MaintenanceExpense.find(query)
        .select(
          "_id vehicleId title date nextServiceOdometer nextServiceOdometerMin nextServiceOdometerMax nextOilChangeOdometer nextOilChangeOdometerMin nextOilChangeOdometerMax isOilChangeCompleted isServiceCompleted"
        )
        .sort({ date: -1 })
        .lean(),
      Vehicle.findOne({ _id: vehicleId, userId, isDeleted: false })
        .select("currentOdometer mileageUnit")
        .lean(),
    ]);

    const currentOdometer = Number(_.get(vehicle, "currentOdometer", 0));
    const mileageUnit = _.get(vehicle, "mileageUnit", "km");

    return items.map((item) => {
      const oilTarget = Number(
        item.nextOilChangeOdometerMin ?? item.nextOilChangeOdometerMax ?? item.nextOilChangeOdometer ?? 0
      );
      const serviceTarget = Number(
        item.nextServiceOdometerMin ?? item.nextServiceOdometerMax ?? item.nextServiceOdometer ?? 0
      );

      return {
        ...item,
        mileageUnit,
        oilRemainingKm: oilTarget > 0 ? oilTarget - currentOdometer : null,
        serviceRemainingKm: serviceTarget > 0 ? serviceTarget - currentOdometer : null,
      };
    });
  },

  aggregateTotalMaintenanceCost: async (userId: string, vehicleId: string, startDate?: Date, endDate?: Date): Promise<{ totalCost: number; count: number }> => {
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

    const result = await MaintenanceExpense.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          totalCost: { $sum: "$cost" },
          count: { $sum: 1 },
        },
      },
    ]);

    return result[0] || { totalCost: 0, count: 0 };
  },

  aggregateMaintenanceStats: async (userId: string, vehicleId: string): Promise<MaintenanceStatsResult> => {
    const match = {
      userId: new mongoose.Types.ObjectId(userId),
      vehicleId: new mongoose.Types.ObjectId(vehicleId),
      isDeleted: false,
    };

    const [[row], vehicle] = await Promise.all([
      MaintenanceExpense.aggregate([
        { $match: match },
        {
          $project: {
            cost: 1,
            category: 1,
          },
        },
        {
          $group: {
            _id: null,
            totalCost: { $sum: { $ifNull: ["$cost", 0] } },
            totalCount: { $sum: 1 },
            oilChangesCount: {
              $sum: {
                $cond: [{ $in: ["$category", ["oil_change", "service_and_oil_change"]] }, 1, 0],
              },
            },
            servicesCount: {
              $sum: {
                $cond: [
                  { $in: ["$category", ["service", "service_and_oil_change"]] },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
      Vehicle.findOne({ _id: vehicleId, userId, isDeleted: false })
        .select("initialOdometer currentOdometer")
        .lean(),
    ]);

    const totalCost = _.round(_.get(row, "totalCost", 0), 2);
    const distanceDriven = Math.max(
      0,
      Number(_.get(vehicle, "currentOdometer", 0)) - Number(_.get(vehicle, "initialOdometer", 0))
    );
    const costPerKm = distanceDriven > 0 && totalCost > 0 ? _.round(totalCost / distanceDriven, 2) : 0;

    return {
      totalCost,
      totalCount: _.get(row, "totalCount", 0),
      oilChangesCount: _.get(row, "oilChangesCount", 0),
      servicesCount: _.get(row, "servicesCount", 0),
      costPerKm,
    };
  },

  aggregateMonthlyMaintenance: async (
    userId: string,
    vehicleId: string,
    page: number,
    limit: number
  ): Promise<MonthlyChartResult> => {
    return await aggregateMonthlyExpenses(MaintenanceExpense, userId, vehicleId, "cost", page, limit);
  },

  findPaginatedMaintenanceLogs: async ({
    userId,
    vehicleId,
    page,
    limit,
    search,
    category,
    month,
    sortBy,
    sortOrder,
  }: MaintenanceLogsQueryParams): Promise<MaintenanceLogsResult> => {
    const filter: Record<string, unknown> = {
      userId: new mongoose.Types.ObjectId(userId),
      vehicleId: new mongoose.Types.ObjectId(vehicleId),
      isDeleted: false,
    };

    if (category && category !== "all") {
      filter.category = category;
    }

    const dateFilter = buildMonthDateFilter(month);
    if (dateFilter) {
      filter.date = dateFilter;
    }

    if (search) {
      const regex = new RegExp(_.escapeRegExp(search), "i");
      filter.$or = [{ title: regex }, { serviceProvider: regex }, { notes: regex }];
    }

    const sortDir = sortOrder === "asc" ? 1 : -1;
    const sort: Record<string, 1 | -1> = { [sortBy]: sortDir, _id: sortDir };
    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      MaintenanceExpense.find(filter)
        .select(
          "_id vehicleId date odometer category title description cost serviceProvider receiptUrl nextServiceOdometer nextServiceOdometerMin nextServiceOdometerMax nextOilChangeOdometer nextOilChangeOdometerMin nextOilChangeOdometerMax isOilChangeCompleted isServiceCompleted notes createdAt"
        )
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      MaintenanceExpense.countDocuments(filter),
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
