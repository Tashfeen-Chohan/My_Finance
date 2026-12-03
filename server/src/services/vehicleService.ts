import { vehicleRepository } from "../repositories/vehicleRepository";
import { IVehicle } from "../models/Vehicle";
import { FuelExpense } from "../models/FuelExpense";
import { MaintenanceExpense } from "../models/MaintenanceExpense";
import { Preference } from "../models/Preference";
import { DEFAULT_FULL_TANK_DISTANCE } from "../constants/preferences";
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

export const updateVehicleOdometer = async (
  vehicleId: string,
  userId: string,
  newOdometer: number
): Promise<IVehicle> => {
  const vehicle = await getVehicleById(vehicleId, userId);

  const [latestFuel, latestFullTank, latestMaintenance, preference] = await Promise.all([
    FuelExpense.findOne({ userId, vehicleId, isDeleted: false })
      .sort({ odometer: -1, date: -1 })
      .select("odometer")
      .lean(),
    FuelExpense.findOne({ userId, vehicleId, isDeleted: false, isLocked: false, isFullTank: true })
      .sort({ date: -1, odometer: -1 })
      .select("odometer")
      .lean(),
    MaintenanceExpense.findOne({ userId, vehicleId, isDeleted: false })
      .sort({ odometer: -1, date: -1 })
      .select("odometer")
      .lean(),
    Preference.findOne({ userId, isDeleted: false }).select("fullTankDistance").lean(),
  ]);

  const unit = vehicle.mileageUnit || "km";
  const minOdometer = Math.max(
    vehicle.initialOdometer || 0,
    latestFuel?.odometer || 0,
    latestMaintenance?.odometer || 0
  );
  const fullTankDistance = Number(preference?.fullTankDistance) || DEFAULT_FULL_TANK_DISTANCE;
  const maxReferenceOdometer = latestFullTank?.odometer ?? minOdometer;
  const maxOdometer = maxReferenceOdometer + 2 * fullTankDistance;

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
  setDefaultVehicle,
  deleteVehicle,
};

