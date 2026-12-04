import mongoose, { Document, Schema } from "mongoose";

export interface IPushSubscription extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  enabled: boolean;
  reminderTimes: string[];
  timezone: string;
  lastNotifiedSlot?: string | null;
  userAgent?: string;
  createdAt: Date;
  updatedAt: Date;
}

const PushSubscriptionSchema: Schema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    endpoint: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
    enabled: {
      type: Boolean,
      default: true,
      index: true,
    },
    reminderTimes: {
      type: [String],
      default: ["09:00", "20:00"],
    },
    timezone: {
      type: String,
      default: "UTC",
    },
    lastNotifiedSlot: {
      type: String,
      default: null,
    },
    userAgent: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

export const PushSubscription = mongoose.model<IPushSubscription>(
  "PushSubscription",
  PushSubscriptionSchema
);

