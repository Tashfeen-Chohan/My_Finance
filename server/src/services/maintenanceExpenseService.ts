import _ from "lodash";
import { MonthlyChartResult } from "../repositories/baseRepository";
import {
  maintenanceExpenseRepository,
  MaintenanceStatsResult,
  MaintenanceLogsQueryParams,
  MaintenanceLogsResult,
} from "../repositories/maintenanceExpenseRepository";
import { vehicleRepository } from "../repositories/vehicleRepository";
import { MaintenanceExpense, IMaintenanceExpense } from "../models/MaintenanceExpense";
import { appendOdometerSnapshot, resolveSnapshotTimestamp } from "./vehicleService";
import { NotFoundError, BadRequestError } from "../errors/ApiError";

export const createMaintenance = async (userId: string, data: Partial<IMaintenanceExpense>): Promise<IMaintenanceExpense> => {
  if (!data.vehicleId) {
    throw BadRequestError("Vehicle ID is required");
  }

  // Auto-complete older active reminders for this vehicle if user is logging a new service/oil change
  const vehicleIdStr = data.vehicleId.toString();
  const isOilChange = data.category === "oil_change" || Boolean(data.nextOilChangeOdometer || data.nextOilChangeOdometerMin);
  const isService = data.category === "service" || Boolean(data.nextServiceOdometer || data.nextServiceOdometerMin);

  if (isOilChange) {
    await MaintenanceExpense.updateMany(
      { vehicleId: vehicleIdStr, userId, isDeleted: false, isOilChangeCompleted: { $ne: true } },
      { $set: { isOilChangeCompleted: true } }
    );
  }
  if (isService) {
    await MaintenanceExpense.updateMany(
      { vehicleId: vehicleIdStr, userId, isDeleted: false, isServiceCompleted: { $ne: true } },
      { $set: { isServiceCompleted: true } }
    );
  }

  const created = await maintenanceExpenseRepository.create({
    ...data,
    userId: userId as unknown as IMaintenanceExpense["userId"],
    createdBy: userId as unknown as IMaintenanceExpense["createdBy"],
    updatedBy: userId as unknown as IMaintenanceExpense["updatedBy"],
  });

  await vehicleRepository.syncOdometer(created.vehicleId.toString());
  if (Number(created.odometer || 0) > 0) {
    await appendOdometerSnapshot({
      userId,
      vehicleId: created.vehicleId,
      odometer: Number(created.odometer),
      recordedAt: resolveSnapshotTimestamp(created.date),
      source: "maintenance",
    });
  }

  return created;
};

export const getAllMaintenance = async (userId: string): Promise<IMaintenanceExpense[]> => {
  return await maintenanceExpenseRepository.findAllForUser(userId);
};

export const getMaintenanceByVehicle = async (vehicleId: string, userId: string): Promise<IMaintenanceExpense[]> => {
  const vehicle = await vehicleRepository.findById(vehicleId);
  if (!vehicle || vehicle.userId.toString() !== userId) {
    throw NotFoundError("Vehicle not found");
  }
  return await maintenanceExpenseRepository.findByVehicleId(vehicleId, userId);
};

export const getMaintenanceById = async (id: string, userId: string): Promise<IMaintenanceExpense> => {
  const record = await maintenanceExpenseRepository.findById(id);
  if (!record || record.userId.toString() !== userId) {
    throw NotFoundError("Maintenance record not found");
  }
  return record;
};

export const getUpcomingServices = async (userId: string, vehicleId: string): Promise<Record<string, unknown>[]> => {
  return await maintenanceExpenseRepository.getUpcomingServices(userId, vehicleId);
};

export const updateMaintenance = async (id: string, userId: string, updateData: Partial<IMaintenanceExpense>): Promise<IMaintenanceExpense> => {
  const existing = await getMaintenanceById(id, userId);

  const updated = await maintenanceExpenseRepository.update(id, {
    ...updateData,
    updatedBy: userId as unknown as IMaintenanceExpense["updatedBy"],
  });

  if (!updated) throw NotFoundError("Maintenance record failed to update");

  if (!_.isUndefined(updateData.odometer) && updateData.odometer !== existing.odometer) {
    await vehicleRepository.syncOdometer(updated.vehicleId.toString());
  }

  return updated;
};

export const deleteMaintenance = async (id: string, userId: string): Promise<void> => {
  const existing = await getMaintenanceById(id, userId);
  await maintenanceExpenseRepository.softDelete(id, userId);
  await vehicleRepository.syncOdometer(existing.vehicleId.toString());
};

export const getMaintenanceStats = async (userId: string, vehicleId: string): Promise<MaintenanceStatsResult> => {
  return await maintenanceExpenseRepository.aggregateMaintenanceStats(userId, vehicleId);
};

export const getMaintenanceMonthly = async (
  userId: string,
  vehicleId: string,
  page: number,
  limit: number
): Promise<MonthlyChartResult> => {
  return await maintenanceExpenseRepository.aggregateMonthlyMaintenance(userId, vehicleId, page, limit);
};

export const getMaintenanceLogs = async (params: MaintenanceLogsQueryParams): Promise<MaintenanceLogsResult> => {
  return await maintenanceExpenseRepository.findPaginatedMaintenanceLogs(params);
};

export const MaintenanceExpenseService = {
  createMaintenance,
  getAllMaintenance,
  getMaintenanceByVehicle,
  getMaintenanceById,
  getMaintenanceStats,
  getMaintenanceMonthly,
  getMaintenanceLogs,
  getUpcomingServices,
  updateMaintenance,
  deleteMaintenance,
};
