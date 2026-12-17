import mongoose from "mongoose";
import _ from "lodash";
import { FuelExpense } from "../models/FuelExpense";
import { MaintenanceExpense } from "../models/MaintenanceExpense";
import { vehicleRepository } from "../repositories/vehicleRepository";
import { fuelExpenseRepository } from "../repositories/fuelExpenseRepository";
import { maintenanceExpenseRepository } from "../repositories/maintenanceExpenseRepository";
import { preferenceRepository } from "../repositories/preferenceRepository";
import { buildFuelGaugeData } from "./vehicleService";
import { DEFAULT_FULL_TANK_DISTANCE, DEFAULT_RESERVE_DISTANCE } from "../constants/preferences";

export interface DashboardStats {
  vehicles: {
    total: number;
    active: number;
  };
  expenses: {
    totalFuelSpend: number;
    totalFuelVolume: number;
    totalMaintenanceSpend: number;
    maintenanceCount: number;
    grandTotalSpend: number;
    fuelPct: number;
    maintenancePct: number;
  };
}

export interface RecentActivityItem {
  id: unknown;
  type: "fuel" | "maintenance";
  title: string;
  cost: number;
  date: Date | string;
  vehicleId: unknown;
}

export interface MonthlyComparisonItem {
  key: string;
  year: number;
  month: number;
  monthName: string;
  label: string;
  fuel: number;
  maintenance: number;
  total: number;
}

export interface DashboardMonthlyComparisonResult {
  months: MonthlyComparisonItem[];
  avgMonthlyCost: {
    all: number;
    fuel: number;
    maintenance: number;
  };
  maxSpend: {
    all: number;
    fuel: number;
    maintenance: number;
  };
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

export const getDashboardStats = async (userId: string, vehicleId: string): Promise<DashboardStats> => {
  const [totalVehicles, fuelData, maintenanceData] = await Promise.all([
    vehicleRepository.countByUserId(userId),
    fuelExpenseRepository.aggregateTotalFuelCost(userId, vehicleId),
    maintenanceExpenseRepository.aggregateTotalMaintenanceCost(userId, vehicleId),
  ]);

  const totalFuelSpend = Number(_.get(fuelData, "totalCost", 0).toFixed(2));
  const totalFuelVolume = Number(_.get(fuelData, "totalVolume", 0).toFixed(2));
  const totalMaintenanceSpend = Number(_.get(maintenanceData, "totalCost", 0).toFixed(2));
  const maintenanceCount = Number(_.get(maintenanceData, "count", 0));
  const grandTotalSpend = Number((totalFuelSpend + totalMaintenanceSpend).toFixed(2));

  const fuelPct = grandTotalSpend > 0 ? Math.round((totalFuelSpend / grandTotalSpend) * 100) : 0;
  const maintenancePct = grandTotalSpend > 0 ? 100 - fuelPct : 0;

  return {
    vehicles: {
      total: totalVehicles,
      active: totalVehicles,
    },
    expenses: {
      totalFuelSpend,
      totalFuelVolume,
      totalMaintenanceSpend,
      maintenanceCount,
      grandTotalSpend,
      fuelPct,
      maintenancePct,
    },
  };
};

export const getDashboardRecentActivity = async (
  userId: string,
  vehicleId: string,
  limit = 5
): Promise<RecentActivityItem[]> => {
  const filter = { userId, vehicleId, isDeleted: false };

  const [fuelExpenses, maintenanceExpenses] = await Promise.all([
    FuelExpense.find(filter)
      .select("quantity totalCost date vehicleId")
      .sort({ date: -1 })
      .limit(limit)
      .lean(),
    MaintenanceExpense.find(filter)
      .select("title cost date vehicleId")
      .sort({ date: -1 })
      .limit(limit)
      .lean(),
  ]);

  const recentFuel = fuelExpenses.map((f) => ({
    id: f._id,
    type: "fuel" as const,
    title: `Fuel Refill - ${f.quantity} L`,
    cost: Number(_.get(f, "totalCost", 0)),
    date: f.date,
    vehicleId: f.vehicleId,
  }));

  const recentMaintenance = maintenanceExpenses.map((m) => ({
    id: m._id,
    type: "maintenance" as const,
    title: m.title,
    cost: Number(_.get(m, "cost", 0)),
    date: m.date,
    vehicleId: m.vehicleId,
  }));

  return [...recentFuel, ...recentMaintenance]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, limit);
};

export const getDashboardUpcomingReminders = async (userId: string, vehicleId: string) => {
  const [upcomingMaintenance, latestFuelRefill, userPreferences, vehicle] = await Promise.all([
    maintenanceExpenseRepository.getUpcomingServices(userId, vehicleId),
    fuelExpenseRepository.getLatestRefill(vehicleId),
    preferenceRepository.findByUserId(userId),
    vehicleRepository.findById(vehicleId),
  ]);

  const fullTankDistance = Number(_.get(userPreferences, "fullTankDistance", DEFAULT_FULL_TANK_DISTANCE));
  const reserveDistance = Number(_.get(userPreferences, "reserveDistance", DEFAULT_RESERVE_DISTANCE));

  let fuelReminder = null;
  if (vehicle && latestFuelRefill && latestFuelRefill.isFullTank && !latestFuelRefill.isLocked) {
    fuelReminder = buildFuelGaugeData({
      vehicle,
      latestFullTank: latestFuelRefill,
      fullTankDistance,
      reserveDistance,
    });
  }

  return {
    maintenance: upcomingMaintenance.slice(0, 10),
    fuel: fuelReminder,
  };
};

export const getDashboardMonthlyComparison = async (
  userId: string,
  vehicleId: string,
  page = 1,
  limit = 6
): Promise<DashboardMonthlyComparisonResult> => {
  const match = {
    userId: new mongoose.Types.ObjectId(userId),
    vehicleId: new mongoose.Types.ObjectId(vehicleId),
    isDeleted: false,
  };

  const [fuelMonthly, maintenanceMonthly] = await Promise.all([
    FuelExpense.aggregate([
      { $match: match },
      {
        $group: {
          _id: {
            year: { $year: "$date" },
            month: { $month: "$date" },
          },
          totalFuel: { $sum: { $ifNull: ["$totalCost", 0] } },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]),
    MaintenanceExpense.aggregate([
      { $match: match },
      {
        $group: {
          _id: {
            year: { $year: "$date" },
            month: { $month: "$date" },
          },
          totalMaintenance: { $sum: { $ifNull: ["$cost", 0] } },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]),
  ]);

  if (_.isEmpty(fuelMonthly) && _.isEmpty(maintenanceMonthly)) {
    return {
      months: [],
      avgMonthlyCost: { all: 0, fuel: 0, maintenance: 0 },
      maxSpend: { all: 1, fuel: 1, maintenance: 1 },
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

  const monthMap = new Map<string, { year: number; month: number; fuel: number; maintenance: number }>();

  fuelMonthly.forEach((f) => {
    const key = `${f._id.year}-${String(f._id.month).padStart(2, "0")}`;
    monthMap.set(key, {
      year: f._id.year,
      month: f._id.month,
      fuel: _.round(f.totalFuel, 2),
      maintenance: 0,
    });
  });

  maintenanceMonthly.forEach((m) => {
    const key = `${m._id.year}-${String(m._id.month).padStart(2, "0")}`;
    const existing = monthMap.get(key) || {
      year: m._id.year,
      month: m._id.month,
      fuel: 0,
      maintenance: 0,
    };
    existing.maintenance = _.round(m.totalMaintenance, 2);
    monthMap.set(key, existing);
  });

  const sortedKeys = Array.from(monthMap.keys()).sort();
  const [earliestYear, earliestMonth] = sortedKeys[0].split("-").map(Number);

  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth() + 1;
  const currentKey = `${currentYear}-${String(currentMonth).padStart(2, "0")}`;

  const totalMonths = Math.max(1, (currentYear - earliestYear) * 12 + (currentMonth - earliestMonth) + 1);
  const totalPages = Math.ceil(totalMonths / limit);
  const safePage = Math.min(page, totalPages);

  // Exclude the ongoing current month from avg monthly cost (consistent with Fuel & Maintenance)
  const completedRows = _.reject(Array.from(monthMap.entries()), ([key]) => key === currentKey).map(
    ([, row]) => row
  );
  const completedMonths = Math.max(0, totalMonths - 1);
  const completedFuelTotal = _.sumBy(completedRows, "fuel");
  const completedMaintTotal = _.sumBy(completedRows, "maintenance");

  const avgMonthlyCost = {
    all: completedMonths > 0 ? Math.round((completedFuelTotal + completedMaintTotal) / completedMonths) : 0,
    fuel: completedMonths > 0 ? Math.round(completedFuelTotal / completedMonths) : 0,
    maintenance: completedMonths > 0 ? Math.round(completedMaintTotal / completedMonths) : 0,
  };

  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const endOffset = (safePage - 1) * limit;
  const startOffset = Math.min(totalMonths - 1, endOffset + limit - 1);

  const months: MonthlyComparisonItem[] = [];
  for (let i = startOffset; i >= endOffset; i--) {
    const d = new Date(Date.UTC(currentYear, currentMonth - 1 - i, 1));
    const year = d.getUTCFullYear();
    const monthNum = d.getUTCMonth() + 1;
    const key = `${year}-${String(monthNum).padStart(2, "0")}`;
    const monthName = monthNames[d.getUTCMonth()];
    const label = `${monthName} '${String(year).slice(-2)}`;

    const entry = monthMap.get(key);
    const fuel = _.get(entry, "fuel", 0);
    const maintenance = _.get(entry, "maintenance", 0);

    months.push({
      key,
      year,
      month: monthNum,
      monthName,
      label,
      fuel,
      maintenance,
      total: _.round(fuel + maintenance, 2),
    });
  }

  const maxSpend = {
    all: _.get(_.maxBy(months, "total"), "total", 0) || 1,
    fuel: _.get(_.maxBy(months, "fuel"), "fuel", 0) || 1,
    maintenance: _.get(_.maxBy(months, "maintenance"), "maintenance", 0) || 1,
  };

  const rangeLabel =
    months.length > 1
      ? `${months[0].label} – ${months[months.length - 1].label}`
      : _.get(months, "[0].label", "");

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
};

export const DashboardService = {
  getStats: getDashboardStats,
  getRecentActivity: getDashboardRecentActivity,
  getUpcomingReminders: getDashboardUpcomingReminders,
  getMonthlyComparison: getDashboardMonthlyComparison,
};
