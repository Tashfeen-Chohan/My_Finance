import mongoose from "mongoose";
import { z } from "zod";

export const createMaintenanceSchema = z.object({
  body: z.object({
    vehicleId: z.string().min(1, "Vehicle ID is required"),
    date: z.string().or(z.date()).default(() => new Date()),
    odometer: z.number().min(0, "Odometer reading cannot be negative"),
    category: z.string().min(1, "Category is required"),
    title: z.string().min(1, "Service title is required").max(150),
    description: z.string().max(2000).optional(),
    cost: z.number().min(0, "Cost cannot be negative"),
    serviceProvider: z.string().max(100).optional(),
    receiptUrl: z.string().url("Invalid receipt URL").or(z.literal("")).optional().nullable(),
    nextServiceOdometer: z.number().min(0).nullable().optional(),
    nextServiceOdometerMin: z.number().min(0).nullable().optional(),
    nextServiceOdometerMax: z.number().min(0).nullable().optional(),
    nextOilChangeOdometer: z.number().min(0).nullable().optional(),
    nextOilChangeOdometerMin: z.number().min(0).nullable().optional(),
    nextOilChangeOdometerMax: z.number().min(0).nullable().optional(),
    isOilChangeCompleted: z.boolean().optional(),
    isServiceCompleted: z.boolean().optional(),
    notes: z.string().max(1000).optional(),
  }),
});

export const updateMaintenanceSchema = z.object({
  params: z.object({
    id: z.string().min(1, "Maintenance ID parameter is required"),
  }),
  body: z.object({
    date: z.string().or(z.date()).optional(),
    odometer: z.number().min(0).optional(),
    category: z.string().min(1).optional(),
    title: z.string().min(1).max(150).optional(),
    description: z.string().max(2000).optional(),
    cost: z.number().min(0).optional(),
    serviceProvider: z.string().max(100).optional(),
    receiptUrl: z.string().url("Invalid receipt URL").or(z.literal("")).optional().nullable(),
    nextServiceOdometer: z.number().min(0).nullable().optional(),
    nextServiceOdometerMin: z.number().min(0).nullable().optional(),
    nextServiceOdometerMax: z.number().min(0).nullable().optional(),
    nextOilChangeOdometer: z.number().min(0).nullable().optional(),
    nextOilChangeOdometerMin: z.number().min(0).nullable().optional(),
    nextOilChangeOdometerMax: z.number().min(0).nullable().optional(),
    isOilChangeCompleted: z.boolean().optional(),
    isServiceCompleted: z.boolean().optional(),
    notes: z.string().max(1000).optional(),
  }),
});

const vehicleIdQuerySchema = z.object({
  query: z.object({
    vehicleId: z
      .string()
      .trim()
      .refine((val) => mongoose.Types.ObjectId.isValid(val), "Invalid vehicle ID"),
  }),
});

export const maintenanceStatsQuerySchema = vehicleIdQuerySchema;
export const upcomingMaintenanceQuerySchema = vehicleIdQuerySchema;

export const maintenanceMonthlyQuerySchema = z.object({
  query: z.object({
    vehicleId: z
      .string()
      .trim()
      .refine((val) => mongoose.Types.ObjectId.isValid(val), "Invalid vehicle ID"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(12).default(6),
  }),
});

export const maintenanceLogsQuerySchema = z.object({
  query: z.object({
    vehicleId: z
      .string()
      .trim()
      .refine((val) => mongoose.Types.ObjectId.isValid(val), "Invalid vehicle ID"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    search: z.string().trim().max(100).optional(),
    category: z.string().trim().optional(),
    month: z
      .union([
        z.enum(["this_month", "last_3_months"]),
        z.string().trim().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Invalid month format. Use YYYY-MM"),
      ])
      .optional(),
    sortBy: z.enum(["date", "cost", "odometer"]).default("date"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  }),
});
