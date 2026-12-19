import mongoose from "mongoose";
import { z } from "zod";

export const createFuelExpenseSchema = z.object({
  body: z.object({
    vehicleId: z.string().min(1, "Vehicle ID is required"),
    date: z.string().or(z.date()).default(() => new Date()),
    odometer: z.number().min(0, "Odometer reading cannot be negative"),
    distanceTraveled: z.number().min(0).optional(),
    quantity: z.number().gt(0, "Fuel quantity must be greater than zero"),
    unitPrice: z.number().min(0, "Unit price cannot be negative"),
    totalCost: z.number().min(0).optional(),
    isFullTank: z.boolean().default(true),
    computedEconomy: z.number().min(0).optional(),
    costPerKM: z.number().min(0).optional(),
    dailyDistanceDriven: z.number().min(0).optional(),
    isLocked: z.boolean().optional(),
    stationName: z.string().max(100).optional(),
    notes: z.string().max(1000).optional(),
  }),
});

export const updateFuelExpenseSchema = z.object({
  params: z.object({
    id: z.string().min(1, "Fuel expense ID parameter is required"),
  }),
  body: z.object({
    date: z.string().or(z.date()).optional(),
    odometer: z.number().min(0).optional(),
    distanceTraveled: z.number().min(0).optional(),
    quantity: z.number().gt(0).optional(),
    unitPrice: z.number().min(0).optional(),
    totalCost: z.number().min(0).optional(),
    isFullTank: z.boolean().optional(),
    computedEconomy: z.number().min(0).optional(),
    costPerKM: z.number().min(0).optional(),
    dailyDistanceDriven: z.number().min(0).optional(),
    isLocked: z.boolean().optional(),
    stationName: z.string().max(100).optional(),
    notes: z.string().max(1000).optional(),
  }),
});

export const expenseIdParamSchema = z.object({
  params: z.object({
    id: z.string().min(1, "Expense ID parameter is required"),
  }),
});

export const fuelStatsQuerySchema = z.object({
  query: z.object({
    vehicleId: z
      .string()
      .trim()
      .refine((val) => mongoose.Types.ObjectId.isValid(val), "Invalid vehicle ID"),
  }),
});

export const fuelMonthlyQuerySchema = z.object({
  query: z.object({
    vehicleId: z
      .string()
      .trim()
      .refine((val) => mongoose.Types.ObjectId.isValid(val), "Invalid vehicle ID"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(12).default(6),
  }),
});

export const fuelLogsQuerySchema = z.object({
  query: z.object({
    vehicleId: z
      .string()
      .trim()
      .refine((val) => mongoose.Types.ObjectId.isValid(val), "Invalid vehicle ID"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    search: z.string().trim().max(100).optional(),
    month: z
      .union([
        z.enum(["this_month", "last_3_months"]),
        z.string().trim().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Invalid month format. Use YYYY-MM"),
      ])
      .optional(),
    sortBy: z
      .enum([
        "date",
        "totalCost",
        "unitPrice",
        "quantity",
        "distanceTraveled",
        "dailyDistanceDriven",
        "computedEconomy",
        "costPerKM",
      ])
      .default("date"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  }),
});

export const fuelTrendsQuerySchema = z.object({
  query: z.object({
    vehicleId: z
      .string()
      .trim()
      .refine((val) => mongoose.Types.ObjectId.isValid(val), "Invalid vehicle ID"),
    mode: z.enum(["monthly", "refill"]).default("monthly"),
    range: z
      .union([
        z.enum(["3m", "6m", "1y", "all"]),
        z.string().trim().regex(/^\d{4}$/, "Invalid year range"),
      ])
      .default("6m"),
  }),
});
