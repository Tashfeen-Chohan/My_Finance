import { Request, Response } from "express";
import { AuthRequest } from "../middleware/authMiddleware";
import {
  createVehicle as createVehicleService,
  getUserVehicles as getUserVehiclesService,
  getVehicleById as getVehicleByIdService,
  getDefaultVehicle as getDefaultVehicleService,
  updateVehicle as updateVehicleService,
  updateVehicleOdometer as updateVehicleOdometerService,
  getVehicleOdometerLogs as getVehicleOdometerLogsService,
  runMonthlyOdometerSnapshotCron as runMonthlyOdometerSnapshotCronService,
  getVehicleFuelGauge as getVehicleFuelGaugeService,
  setDefaultVehicle as setDefaultVehicleService,
  deleteVehicle as deleteVehicleService,
} from "../services/vehicleService";
import { UnauthorizedError } from "../errors/ApiError";

export const createVehicle = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const vehicle = await createVehicleService(req.user.id, req.body);
  res.status(201).json({ success: true, data: vehicle });
};

export const getVehicles = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const vehicles = await getUserVehiclesService(req.user.id);
  res.json({ success: true, data: vehicles });
};

export const getDefaultVehicle = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const vehicle = await getDefaultVehicleService(req.user.id);
  res.json({ success: true, data: vehicle });
};

export const getVehicleById = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const vehicle = await getVehicleByIdService(String(req.params.id), req.user.id);
  res.json({ success: true, data: vehicle });
};

export const updateVehicle = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const vehicle = await updateVehicleService(String(req.params.id), req.user.id, req.body);
  res.json({ success: true, data: vehicle });
};

export const getDefaultFuelGauge = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const gauge = await getVehicleFuelGaugeService("default", req.user.id);
  res.json({ success: true, data: gauge });
};

export const getFuelGaugeById = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const gauge = await getVehicleFuelGaugeService(String(req.params.id), req.user.id);
  res.json({ success: true, data: gauge });
};

export const updateVehicleOdometer = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const isWidget =
    Boolean(req.headers["x-widget-token"]) ||
    Boolean(req.headers.authorization?.startsWith("Bearer rlw_"));
  const vehicle = await updateVehicleOdometerService(
    String(req.params.id),
    req.user.id,
    Number(req.body.currentOdometer),
    isWidget ? "widget" : "web"
  );
  res.json({ success: true, data: vehicle });
};

export const getVehicleOdometerLogs = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const month = typeof req.query.month === "string" ? req.query.month : undefined;
  const page = typeof req.query.page === "string" ? Number(req.query.page) : 1;
  const limit = typeof req.query.limit === "string" ? Number(req.query.limit) : 10;
  const result = await getVehicleOdometerLogsService(String(req.params.id), req.user.id, month, page, limit);
  res.json({ success: true, data: result });
};

export const triggerMonthlyOdometerSnapshotCron = async (req: Request, res: Response): Promise<void> => {
  const month = typeof req.query.month === "string" ? req.query.month : undefined;
  const result = await runMonthlyOdometerSnapshotCronService(month);
  res.json({ success: true, data: result });
};

export const setDefaultVehicle = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const vehicle = await setDefaultVehicleService(String(req.params.id), req.user.id);
  res.json({ success: true, data: vehicle });
};

export const deleteVehicle = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  await deleteVehicleService(String(req.params.id), req.user.id);
  res.json({ success: true, message: "Vehicle deleted successfully" });
};
