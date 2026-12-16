import mongoose from "mongoose";
import { z } from "zod";

export const monthlyReportPdfQuerySchema = z.object({
  query: z.object({
    vehicleId: z
      .string()
      .trim()
      .refine((val) => mongoose.Types.ObjectId.isValid(val), "Invalid vehicle ID"),
    month: z
      .string()
      .trim()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Invalid month format. Use YYYY-MM (e.g. 2026-11)")
      .optional(),
  }),
});
