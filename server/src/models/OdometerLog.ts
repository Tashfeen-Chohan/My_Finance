import mongoose, { Document, Schema } from "mongoose";

export type OdometerLogSource = "widget" | "web" | "cron" | "fuel" | "maintenance";

export interface IOdometerLog extends Document {
  userId: mongoose.Types.ObjectId;
  vehicleId: mongoose.Types.ObjectId;
  odometer: number;
  recordedAt: Date;
  source: OdometerLogSource;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const odometerLogSchema = new Schema<IOdometerLog>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    vehicleId: {
      type: Schema.Types.ObjectId,
      ref: "Vehicle",
      required: true,
      index: true,
    },
    odometer: {
      type: Number,
      required: true,
      min: [0, "Odometer cannot be negative"],
    },
    recordedAt: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    source: {
      type: String,
      enum: ["widget", "web", "cron", "fuel", "maintenance"],
      required: true,
      default: "web",
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

odometerLogSchema.index({ userId: 1, vehicleId: 1, recordedAt: 1 });

export const OdometerLog = mongoose.model<IOdometerLog>("OdometerLog", odometerLogSchema);
