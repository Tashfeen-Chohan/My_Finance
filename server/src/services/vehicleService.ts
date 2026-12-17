import _ from "lodash";
import { vehicleRepository } from "../repositories/vehicleRepository";
import { User } from "../models/User";
import { Vehicle, IVehicle } from "../models/Vehicle";
import { FuelExpense } from "../models/FuelExpense";
import { MaintenanceExpense } from "../models/MaintenanceExpense";
import { OdometerLog, OdometerLogSource } from "../models/OdometerLog";
import { Preference } from "../models/Preference";
import { DEFAULT_FULL_TANK_DISTANCE, DEFAULT_RESERVE_DISTANCE } from "../constants/preferences";
import { NotFoundError, BadRequestError } from "../errors/ApiError";
import { resolveTargetMonth } from "./monthlyReportService";
import { logger } from "../utils/logger";

export const createVehicle = async (userId: string, data: Partial<IVehicle>): Promise<IVehicle> => {
  if (data.initialOdometer !== undefined && data.currentOdometer !== undefined) {
    if (data.currentOdometer < data.initialOdometer) {
      throw BadRequestError("Current odometer reading cannot be less than initial odometer reading");
    }
  }

  // If this is the user's first vehicle or set as default, handle defaults
  const userVehicles = await vehicleRepository.findByUserId(userId);
  const isFirstVehicle = userVehicles.length === 0;

  if (data.isDefault || isFirstVehicle) {
    await vehicleRepository.clearDefaultVehicles(userId);
    data.isDefault = true;
  }

  return await vehicleRepository.create({
    ...data,
    userId: userId as unknown as IVehicle["userId"],
    createdBy: userId as unknown as IVehicle["createdBy"],
    updatedBy: userId as unknown as IVehicle["updatedBy"],
  });
};

export const getUserVehicles = async (userId: string): Promise<IVehicle[]> => {
  return await vehicleRepository.findByUserId(userId);
};

export const getVehicleById = async (vehicleId: string, userId: string): Promise<IVehicle> => {
  const vehicle = await vehicleRepository.findById(vehicleId);
  if (!vehicle || vehicle.userId.toString() !== userId) {
    throw NotFoundError("Vehicle not found");
  }
  return vehicle;
};

export const updateVehicle = async (vehicleId: string, userId: string, updateData: Partial<IVehicle>): Promise<IVehicle> => {
  const vehicle = await getVehicleById(vehicleId, userId);

  if (updateData.currentOdometer !== undefined && updateData.currentOdometer < vehicle.initialOdometer) {
    throw BadRequestError("Current odometer reading cannot be less than initial odometer reading");
  }

  if (updateData.isDefault) {
    await vehicleRepository.setDefaultVehicle(vehicleId, userId);
  }

  const updated = await vehicleRepository.update(vehicleId, {
    ...updateData,
    updatedBy: userId as unknown as IVehicle["updatedBy"],
  });

  if (!updated) {
    throw NotFoundError("Vehicle failed to update");
  }

  return updated;
};

export const getDefaultVehicle = async (userId: string): Promise<IVehicle | null> => {
  let defaultVehicle = await vehicleRepository.findDefaultByUserId(userId);
  if (!defaultVehicle) {
    const userVehicles = await vehicleRepository.findByUserId(userId);
    if (userVehicles.length > 0) {
      await vehicleRepository.setDefaultVehicle(userVehicles[0]._id.toString(), userId);
      defaultVehicle = await vehicleRepository.findById(userVehicles[0]._id.toString());
    }
  }
  return defaultVehicle;
};

export const setDefaultVehicle = async (vehicleId: string, userId: string): Promise<IVehicle> => {
  await getVehicleById(vehicleId, userId);
  await vehicleRepository.setDefaultVehicle(vehicleId, userId);
  return await getVehicleById(vehicleId, userId);
};

async function getVehicleOdometerContext(vehicle: IVehicle, userId: string) {
  const vehicleId = vehicle._id.toString();

  const [latestFuel, latestFullTank, latestMaintenance, preference] = await Promise.all([
    FuelExpense.findOne({ userId, vehicleId, isDeleted: false })
      .sort({ odometer: -1, date: -1 })
      .select("odometer")
      .lean(),
    FuelExpense.findOne({ userId, vehicleId, isDeleted: false, isLocked: false, isFullTank: true })
      .sort({ date: -1, odometer: -1 })
      .select("odometer date stationName")
      .lean(),
    MaintenanceExpense.findOne({ userId, vehicleId, isDeleted: false })
      .sort({ odometer: -1, date: -1 })
      .select("odometer")
      .lean(),
    Preference.findOne({ userId, isDeleted: false })
      .select("fullTankDistance reserveDistance")
      .lean(),
  ]);

  const unit = vehicle.mileageUnit || "km";
  const minOdometer = Math.max(
    vehicle.initialOdometer || 0,
    latestFuel?.odometer || 0,
    latestMaintenance?.odometer || 0
  );
  const fullTankDistance = Number(preference?.fullTankDistance) || DEFAULT_FULL_TANK_DISTANCE;
  const reserveDistance = Number(preference?.reserveDistance) ?? DEFAULT_RESERVE_DISTANCE;
  const maxReferenceOdometer = latestFullTank?.odometer ?? minOdometer;
  const maxOdometer = maxReferenceOdometer + 2 * fullTankDistance;

  return {
    unit,
    minOdometer,
    maxOdometer,
    fullTankDistance,
    reserveDistance,
    latestFullTank,
  };
}

export interface WidgetReminderTarget {
  title: string;
  minOdometer: number | null;
  maxOdometer: number | null;
  targetOdometer: number;
  kmRemaining: number;
  isOverdue: boolean;
}

async function getVehicleUpcomingWidgetReminders(
  vehicleId: string,
  userId: string,
  liveOdometer: number
): Promise<{ nextOilChange: WidgetReminderTarget | null; nextService: WidgetReminderTarget | null }> {
  const items = await MaintenanceExpense.find({
    userId,
    vehicleId,
    isDeleted: false,
    $or: [
      { isOilChangeCompleted: { $ne: true }, nextOilChangeOdometer: { $gt: 0 } },
      { isOilChangeCompleted: { $ne: true }, nextOilChangeOdometerMin: { $gt: 0 } },
      { isOilChangeCompleted: { $ne: true }, nextOilChangeOdometerMax: { $gt: 0 } },
      { isServiceCompleted: { $ne: true }, nextServiceOdometer: { $gt: 0 } },
      { isServiceCompleted: { $ne: true }, nextServiceOdometerMin: { $gt: 0 } },
      { isServiceCompleted: { $ne: true }, nextServiceOdometerMax: { $gt: 0 } },
    ],
  })
    .select(
      "title nextOilChangeOdometer nextOilChangeOdometerMin nextOilChangeOdometerMax isOilChangeCompleted nextServiceOdometer nextServiceOdometerMin nextServiceOdometerMax isServiceCompleted"
    )
    .lean();

  let nextOilChange: WidgetReminderTarget | null = null;
  let nextService: WidgetReminderTarget | null = null;

  for (const item of items) {
    const oilMin = item.nextOilChangeOdometerMin ?? (item.nextOilChangeOdometerMax ? null : item.nextOilChangeOdometer ?? null);
    const oilMax = item.nextOilChangeOdometerMax ?? (item.nextOilChangeOdometerMin ? null : item.nextOilChangeOdometer ?? null);
    if (!item.isOilChangeCompleted && (oilMin || oilMax)) {
      const target = Number(oilMin || oilMax || 0);
      if (!nextOilChange || target < nextOilChange.targetOdometer) {
        nextOilChange = {
          title: item.title,
          minOdometer: oilMin ? Number(oilMin) : null,
          maxOdometer: oilMax ? Number(oilMax) : null,
          targetOdometer: target,
          kmRemaining: target - liveOdometer,
          isOverdue: liveOdometer >= target,
        };
      }
    }

    const svcMin = item.nextServiceOdometerMin ?? (item.nextServiceOdometerMax ? null : item.nextServiceOdometer ?? null);
    const svcMax = item.nextServiceOdometerMax ?? (item.nextServiceOdometerMin ? null : item.nextServiceOdometer ?? null);
    if (!item.isServiceCompleted && (svcMin || svcMax)) {
      const target = Number(svcMin || svcMax || 0);
      if (!nextService || target < nextService.targetOdometer) {
        nextService = {
          title: item.title,
          minOdometer: svcMin ? Number(svcMin) : null,
          maxOdometer: svcMax ? Number(svcMax) : null,
          targetOdometer: target,
          kmRemaining: target - liveOdometer,
          isOverdue: liveOdometer >= target,
        };
      }
    }
  }

  return { nextOilChange, nextService };
}

export interface FuelGaugeInput {
  vehicle: Pick<IVehicle, "_id" | "name" | "mileageUnit" | "currentOdometer">;
  latestFullTank: { odometer?: number; date?: Date; stationName?: string } | null;
  fullTankDistance: number;
  reserveDistance: number;
  minOdometer?: number;
  maxOdometer?: number;
}

export function buildFuelGaugeData({
  vehicle,
  latestFullTank,
  fullTankDistance,
  reserveDistance,
  minOdometer = 0,
  maxOdometer = 0,
}: FuelGaugeInput) {
  const vehicleId = vehicle._id.toString();
  const unit = _.get(vehicle, "mileageUnit", "km");
  const vehicleOdometer = Number(_.get(vehicle, "currentOdometer", 0));

  if (!latestFullTank) {
    return {
      vehicleId,
      vehicleName: vehicle.name,
      unit,
      hasFullTankRefill: false,
      currentOdometer: vehicleOdometer,
      minOdometer,
      maxOdometer,
      refillOdometer: vehicleOdometer,
      refillDate: null,
      stationName: null,
      fullTankDistance,
      reserveDistance,
      kmDriven: 0,
      kmToReserve: 0,
      kmRemaining: 0,
      fuelPercent: 0,
      expectedReserveOdometer: vehicleOdometer,
      expectedEmptyOdometer: vehicleOdometer,
      status: "no_refill" as const,
      fuelTier: "no_refill" as const,
      statusLabel: "No Full Tank Refill",
    };
  }

  const refillOdometer = Number(_.get(latestFullTank, "odometer", 0));
  const liveOdometer = Math.max(refillOdometer, vehicleOdometer);
  const reserveTriggerDistance = Math.max(1, fullTankDistance - reserveDistance);
  const expectedReserveOdometer = refillOdometer + reserveTriggerDistance;
  const expectedEmptyOdometer = refillOdometer + fullTankDistance;

  const kmDriven = Math.max(0, liveOdometer - refillOdometer);
  const kmRemaining = Math.max(0, fullTankDistance - kmDriven);
  const kmToReserve = Math.max(0, expectedReserveOdometer - liveOdometer);
  const fuelPercent = Math.max(0, Math.min(100, Math.round((kmRemaining / fullTankDistance) * 100)));

  const isEmpty = kmRemaining <= 0;
  const isReserve = !isEmpty && kmRemaining <= reserveDistance;
  const status = isEmpty ? ("empty" as const) : isReserve ? ("reserve" as const) : ("healthy" as const);

  const fuelTier = isEmpty
    ? ("empty" as const)
    : isReserve
    ? ("reserve" as const)
    : fuelPercent >= 80
    ? ("full" as const)
    : fuelPercent >= 50
    ? ("good" as const)
    : ("moderate" as const);

  const FUEL_TIER_LABELS = {
    empty: "Refill Now",
    reserve: "Reserve Zone",
    moderate: "Moderate Range",
    good: "Good Range",
    full: "Full Tank",
  } as const;

  const statusLabel = FUEL_TIER_LABELS[fuelTier];

  return {
    vehicleId,
    vehicleName: vehicle.name,
    unit,
    hasFullTankRefill: true,
    currentOdometer: liveOdometer,
    minOdometer,
    maxOdometer,
    refillOdometer,
    refillDate: _.get(latestFullTank, "date", null),
    stationName: _.get(latestFullTank, "stationName", null),
    fullTankDistance,
    reserveDistance,
    kmDriven,
    kmToReserve,
    kmRemaining,
    fuelPercent,
    expectedReserveOdometer,
    expectedEmptyOdometer,
    status,
    fuelTier,
    statusLabel,
  };
}

export const getVehicleFuelGauge = async (vehicleIdOrDefault: string, userId: string) => {
  const vehicle =
    vehicleIdOrDefault === "default"
      ? await getDefaultVehicle(userId)
      : await getVehicleById(vehicleIdOrDefault, userId);

  if (!vehicle) {
    throw NotFoundError("No vehicle found");
  }

  const ctx = await getVehicleOdometerContext(vehicle, userId);
  const gauge = buildFuelGaugeData({
    vehicle,
    latestFullTank: ctx.latestFullTank,
    fullTankDistance: ctx.fullTankDistance,
    reserveDistance: ctx.reserveDistance,
    minOdometer: ctx.minOdometer,
    maxOdometer: ctx.maxOdometer,
  });

  const upcomingReminders = await getVehicleUpcomingWidgetReminders(
    gauge.vehicleId,
    userId,
    gauge.currentOdometer
  );

  return {
    ...gauge,
    upcomingReminders,
  };
};

export function resolveSnapshotTimestamp(entryDate?: Date | string | null): Date {
  const now = new Date();
  if (!entryDate) return now;
  const parsed = new Date(entryDate);
  if (Number.isNaN(parsed.getTime())) return now;

  // Date inputs often arrive as midnight UTC ("YYYY-MM-DD"); preserve the calendar date with current time-of-day
  const sameDay =
    parsed.getUTCFullYear() === now.getFullYear() &&
    parsed.getUTCMonth() === now.getMonth() &&
    parsed.getUTCDate() === now.getDate();
  if (sameDay) return now;

  return new Date(
    Date.UTC(
      parsed.getUTCFullYear(),
      parsed.getUTCMonth(),
      parsed.getUTCDate(),
      now.getUTCHours(),
      now.getUTCMinutes(),
      now.getUTCSeconds(),
      now.getUTCMilliseconds()
    )
  );
}

export async function appendOdometerSnapshot(params: {
  userId: string;
  vehicleId: string | IVehicle["_id"];
  odometer: number;
  recordedAt?: Date;
  source: OdometerLogSource;
}): Promise<void> {
  await OdometerLog.create({
    userId: params.userId,
    vehicleId: params.vehicleId,
    odometer: params.odometer,
    recordedAt: params.recordedAt || new Date(),
    source: params.source,
  });
}

export const updateVehicleOdometer = async (
  vehicleId: string,
  userId: string,
  newOdometer: number,
  source: OdometerLogSource = "web"
): Promise<IVehicle> => {
  const vehicle = await getVehicleById(vehicleId, userId);
  const { unit, minOdometer, maxOdometer } = await getVehicleOdometerContext(vehicle, userId);

  if (newOdometer < minOdometer) {
    throw BadRequestError(
      `Odometer cannot be less than last recorded reading (${minOdometer.toLocaleString()} ${unit})`
    );
  }

  if (newOdometer > maxOdometer) {
    throw BadRequestError(
      `Odometer cannot exceed 2x tank capacity above reference (${maxOdometer.toLocaleString()} ${unit})`
    );
  }

  const updated = await vehicleRepository.update(vehicleId, {
    currentOdometer: newOdometer,
    updatedBy: userId as unknown as IVehicle["updatedBy"],
  });

  if (!updated) {
    throw NotFoundError("Vehicle failed to update");
  }

  await appendOdometerSnapshot({
    userId,
    vehicleId: updated._id,
    odometer: newOdometer,
    recordedAt: new Date(),
    source,
  });

  return updated;
};

export const getVehicleOdometerLogs = async (
  vehicleId: string,
  userId: string,
  month?: string,
  page = 1,
  limit = 10
) => {
  await getVehicleById(vehicleId, userId);

  const filter: Record<string, unknown> = { userId, vehicleId, isDeleted: false };
  if (month) {
    const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month.trim());
    if (!match) {
      throw BadRequestError("Invalid month format. Use YYYY-MM");
    }
    const year = Number(match[1]);
    const monthIndex = Number(match[2]) - 1;
    filter.recordedAt = {
      $gte: new Date(Date.UTC(year, monthIndex, 1, 0, 0, 0, 0)),
      $lt: new Date(Date.UTC(year, monthIndex + 1, 1, 0, 0, 0, 0)),
    };
  }

  const safePage = Math.max(1, Math.floor(page) || 1);
  const safeLimit = Math.min(50, Math.max(1, Math.floor(limit) || 10));
  const skip = (safePage - 1) * safeLimit;

  const [logs, total] = await Promise.all([
    OdometerLog.find(filter)
      .select("_id odometer recordedAt source")
      .sort({ recordedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    OdometerLog.countDocuments(filter),
  ]);

  return {
    logs,
    total,
    page: safePage,
    limit: safeLimit,
    hasMore: skip + logs.length < total,
  };
};

export const runMonthlyOdometerSnapshotCron = async (
  monthParam?: string
): Promise<{ monthKey: string; snapshotsCreated: number }> => {
  const { year, monthIndex, monthKey } = resolveTargetMonth(monthParam);
  const users = await User.find({ isDeleted: false }).select("_id").lean();

  const closingDate = new Date(Date.UTC(year, monthIndex + 1, 0, 23, 59, 59, 999));
  const openingDate = new Date(Date.UTC(year, monthIndex + 1, 1, 0, 0, 0, 0));

  let snapshotsCreated = 0;

  for (const user of users) {
    const vehicles = await Vehicle.find({ userId: user._id, isDeleted: false })
      .select("_id currentOdometer")
      .lean();

    for (const v of vehicles) {
      const odo = Number(v.currentOdometer || 0);
      if (odo <= 0) continue;

      for (const recordedAt of [closingDate, openingDate]) {
        const exists = await OdometerLog.exists({
          userId: user._id,
          vehicleId: v._id,
          source: "cron",
          recordedAt,
          isDeleted: false,
        });
        if (!exists) {
          await OdometerLog.create({
            userId: user._id,
            vehicleId: v._id,
            odometer: odo,
            recordedAt,
            source: "cron",
          });
          snapshotsCreated++;
        }
      }
    }
  }

  logger.info(`[OdometerSnapshotCron] Created ${snapshotsCreated} boundary snapshot(s) for ${monthKey}`);
  return { monthKey, snapshotsCreated };
};

export const deleteVehicle = async (vehicleId: string, userId: string): Promise<void> => {
  const vehicle = await getVehicleById(vehicleId, userId);
  await vehicleRepository.softDelete(vehicle._id.toString(), userId);
};

export const VehicleService = {
  createVehicle,
  getUserVehicles,
  getVehicleById,
  getDefaultVehicle,
  updateVehicle,
  updateVehicleOdometer,
  getVehicleOdometerLogs,
  getVehicleFuelGauge,
  setDefaultVehicle,
  deleteVehicle,
};

