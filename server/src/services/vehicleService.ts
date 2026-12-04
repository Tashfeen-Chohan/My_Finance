import { vehicleRepository } from "../repositories/vehicleRepository";
import { IVehicle } from "../models/Vehicle";
import { FuelExpense } from "../models/FuelExpense";
import { MaintenanceExpense } from "../models/MaintenanceExpense";
import { Preference } from "../models/Preference";
import { DEFAULT_FULL_TANK_DISTANCE, DEFAULT_RESERVE_DISTANCE } from "../constants/preferences";
import { NotFoundError, BadRequestError } from "../errors/ApiError";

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

export const getVehicleFuelGauge = async (vehicleIdOrDefault: string, userId: string) => {
  const vehicle =
    vehicleIdOrDefault === "default"
      ? await getDefaultVehicle(userId)
      : await getVehicleById(vehicleIdOrDefault, userId);

  if (!vehicle) {
    throw NotFoundError("No vehicle found");
  }

  const ctx = await getVehicleOdometerContext(vehicle, userId);
  const vehicleOdometer = Number(vehicle.currentOdometer || 0);

  if (!ctx.latestFullTank) {
    return {
      vehicleId: vehicle._id.toString(),
      vehicleName: vehicle.name,
      unit: ctx.unit,
      hasFullTankRefill: false,
      currentOdometer: vehicleOdometer,
      minOdometer: ctx.minOdometer,
      maxOdometer: ctx.maxOdometer,
      refillOdometer: vehicleOdometer,
      refillDate: null,
      stationName: null,
      fullTankDistance: ctx.fullTankDistance,
      reserveDistance: ctx.reserveDistance,
      kmDriven: 0,
      kmToReserve: 0,
      kmRemaining: 0,
      fuelPercent: 0,
      expectedReserveOdometer: vehicleOdometer,
      expectedEmptyOdometer: vehicleOdometer,
      status: "no_refill" as const,
      statusLabel: "No Full Tank Refill",
    };
  }

  const refillOdometer = Number(ctx.latestFullTank.odometer || 0);
  const liveOdometer = Math.max(refillOdometer, vehicleOdometer);
  const reserveTriggerDistance = Math.max(1, ctx.fullTankDistance - ctx.reserveDistance);
  const expectedReserveOdometer = refillOdometer + reserveTriggerDistance;
  const expectedEmptyOdometer = refillOdometer + ctx.fullTankDistance;

  const kmDriven = Math.max(0, liveOdometer - refillOdometer);
  const kmRemaining = Math.max(0, ctx.fullTankDistance - kmDriven);
  const kmToReserve = Math.max(0, expectedReserveOdometer - liveOdometer);
  const fuelPercent = Math.max(0, Math.min(100, Math.round((kmRemaining / ctx.fullTankDistance) * 100)));

  const isEmpty = kmRemaining <= 0;
  const isReserve = !isEmpty && kmRemaining <= ctx.reserveDistance;
  const status = isEmpty ? ("empty" as const) : isReserve ? ("reserve" as const) : ("healthy" as const);
  const statusLabel = isEmpty ? "Empty / Refill Now" : isReserve ? "Reserve Zone" : "Healthy Range";

  return {
    vehicleId: vehicle._id.toString(),
    vehicleName: vehicle.name,
    unit: ctx.unit,
    hasFullTankRefill: true,
    currentOdometer: liveOdometer,
    minOdometer: ctx.minOdometer,
    maxOdometer: ctx.maxOdometer,
    refillOdometer,
    refillDate: ctx.latestFullTank.date || null,
    stationName: ctx.latestFullTank.stationName || null,
    fullTankDistance: ctx.fullTankDistance,
    reserveDistance: ctx.reserveDistance,
    kmDriven,
    kmToReserve,
    kmRemaining,
    fuelPercent,
    expectedReserveOdometer,
    expectedEmptyOdometer,
    status,
    statusLabel,
  };
};

export const updateVehicleOdometer = async (
  vehicleId: string,
  userId: string,
  newOdometer: number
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

  return updated;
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
  getVehicleFuelGauge,
  setDefaultVehicle,
  deleteVehicle,
};

