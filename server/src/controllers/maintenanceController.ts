import { Response } from "express";
import _ from "lodash";
import { AuthRequest } from "../middleware/authMiddleware";
import {
  createMaintenance as createMaintenanceService,
  getAllMaintenance as getAllMaintenanceService,
  getMaintenanceByVehicle as getMaintenanceByVehicleService,
  getMaintenanceById as getMaintenanceByIdService,
  getMaintenanceStats as getMaintenanceStatsService,
  getMaintenanceMonthly as getMaintenanceMonthlyService,
  getMaintenanceLogs as getMaintenanceLogsService,
  getUpcomingServices as getUpcomingServicesService,
  updateMaintenance as updateMaintenanceService,
  deleteMaintenance as deleteMaintenanceService,
} from "../services/maintenanceExpenseService";
import { UnauthorizedError } from "../errors/ApiError";

export const createMaintenance = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const record = await createMaintenanceService(req.user.id, req.body);
  res.status(201).json({ success: true, data: record });
};

export const getAllMaintenance = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const records = await getAllMaintenanceService(req.user.id);
  res.json({ success: true, data: records });
};

export const getMaintenanceByVehicle = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const records = await getMaintenanceByVehicleService(String(req.params.vehicleId), req.user.id);
  res.json({ success: true, data: records });
};

export const getMaintenanceById = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const record = await getMaintenanceByIdService(String(req.params.id), req.user.id);
  res.json({ success: true, data: record });
};

export const getMaintenanceStats = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const vehicleId = String(_.get(req, "query.vehicleId"));
  const stats = await getMaintenanceStatsService(req.user.id, vehicleId);
  res.json({ success: true, data: stats });
};

export const getMaintenanceMonthly = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const vehicleId = String(_.get(req, "query.vehicleId"));
  const page = Number(_.get(req, "query.page"));
  const limit = Number(_.get(req, "query.limit"));
  const data = await getMaintenanceMonthlyService(req.user.id, vehicleId, page, limit);
  res.json({ success: true, data });
};

export const getMaintenanceLogs = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const data = await getMaintenanceLogsService({
    userId: req.user.id,
    vehicleId: String(_.get(req, "query.vehicleId")),
    page: Number(_.get(req, "query.page")),
    limit: Number(_.get(req, "query.limit")),
    search: _.get(req, "query.search") as string | undefined,
    category: _.get(req, "query.category") as string | undefined,
    month: _.get(req, "query.month") as string | undefined,
    sortBy: String(_.get(req, "query.sortBy")),
    sortOrder: _.get(req, "query.sortOrder") as "asc" | "desc",
  });
  res.json({ success: true, data });
};

export const getUpcomingServices = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const vehicleId = String(_.get(req, "query.vehicleId"));
  const upcoming = await getUpcomingServicesService(req.user.id, vehicleId);
  res.json({ success: true, data: upcoming });
};

export const updateMaintenance = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const record = await updateMaintenanceService(String(req.params.id), req.user.id, req.body);
  res.json({ success: true, data: record });
};

export const deleteMaintenance = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  await deleteMaintenanceService(String(req.params.id), req.user.id);
  res.json({ success: true, message: "Maintenance record deleted successfully" });
};
