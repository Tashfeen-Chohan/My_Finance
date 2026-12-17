import mongoose from "mongoose";
import { z } from "zod";

const vehicleIdQuerySchema = z.object({
  query: z.object({
    vehicleId: z
      .string()
      .trim()
      .refine((val) => mongoose.Types.ObjectId.isValid(val), "Invalid vehicle ID"),
  }),
});

export const dashboardStatsQuerySchema = vehicleIdQuerySchema;
export const dashboardRecentActivityQuerySchema = vehicleIdQuerySchema;
export const dashboardUpcomingRemindersQuerySchema = vehicleIdQuerySchema;

export const dashboardMonthlyComparisonQuerySchema = z.object({
  query: z.object({
    vehicleId: z
      .string()
      .trim()
      .refine((val) => mongoose.Types.ObjectId.isValid(val), "Invalid vehicle ID"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(12).default(6),
  }),
});
