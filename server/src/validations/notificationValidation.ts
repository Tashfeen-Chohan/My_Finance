import { z } from "zod";

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const subscribePushSchema = z.object({
  body: z.object({
    subscription: z.object({
      endpoint: z.string().url("Valid push endpoint URL is required"),
      keys: z.object({
        p256dh: z.string().min(1, "p256dh key is required"),
        auth: z.string().min(1, "auth key is required"),
      }),
    }),
    reminderTimes: z.array(z.string().regex(timeRegex, "Time must be in HH:mm format")).max(12).optional(),
    timezone: z.string().min(1).max(100).optional(),
  }),
});

export const unsubscribePushSchema = z.object({
  body: z.object({
    endpoint: z.string().url("Valid push endpoint URL is required"),
  }),
});

export const updateScheduleSchema = z.object({
  body: z.object({
    enabled: z.boolean().optional(),
    reminderTimes: z
      .array(z.string().regex(timeRegex, "Time must be in HH:mm format"))
      .min(1, "At least one reminder time is required")
      .max(12, "Maximum 12 reminders per day")
      .optional(),
    timezone: z.string().min(1).max(100).optional(),
  }),
});

