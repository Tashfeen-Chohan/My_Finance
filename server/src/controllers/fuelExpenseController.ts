import { Response } from "express";
import _ from "lodash";
import { AuthRequest } from "../middleware/authMiddleware";
import {
  createFuelExpense as createFuelExpenseService,
  getUserFuelExpenses as getUserFuelExpensesService,
  getFuelExpensesByVehicle as getFuelExpensesByVehicleService,
  getFuelExpenseById as getFuelExpenseByIdService,
  getFuelStats as getFuelStatsService,
  getFuelMonthly as getFuelMonthlyService,
  getFuelLogs as getFuelLogsService,
  getFuelTrends as getFuelTrendsService,
  updateFuelExpense as updateFuelExpenseService,
  deleteFuelExpense as deleteFuelExpenseService,
} from "../services/fuelExpenseService";
import { UnauthorizedError } from "../errors/ApiError";

export const createFuelExpense = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const expense = await createFuelExpenseService(req.user.id, req.body);
  res.status(201).json({ success: true, data: expense });
};

export const getAllFuelExpenses = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const expenses = await getUserFuelExpensesService(req.user.id);
  res.json({ success: true, data: expenses });
};

export const getFuelExpensesByVehicle = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const expenses = await getFuelExpensesByVehicleService(String(req.params.vehicleId), req.user.id);
  res.json({ success: true, data: expenses });
};

export const getFuelStats = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const vehicleId = String(_.get(req, "query.vehicleId"));
  const stats = await getFuelStatsService(req.user.id, vehicleId);

  res.json({ success: true, data: stats });
};

export const getFuelMonthly = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const vehicleId = String(_.get(req, "query.vehicleId"));
  const page = Number(_.get(req, "query.page"));
  const limit = Number(_.get(req, "query.limit"));
  const data = await getFuelMonthlyService(req.user.id, vehicleId, page, limit);

  res.json({ success: true, data });
};

export const getFuelLogs = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const data = await getFuelLogsService({
    userId: req.user.id,
    vehicleId: String(_.get(req, "query.vehicleId")),
    page: Number(_.get(req, "query.page")),
    limit: Number(_.get(req, "query.limit")),
    search: _.get(req, "query.search") as string | undefined,
    month: _.get(req, "query.month") as string | undefined,
    sortBy: String(_.get(req, "query.sortBy")),
    sortOrder: _.get(req, "query.sortOrder") as "asc" | "desc",
  });

  res.json({ success: true, data });
};

export const getFuelTrends = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const data = await getFuelTrendsService({
    userId: req.user.id,
    vehicleId: String(_.get(req, "query.vehicleId")),
    mode: _.get(req, "query.mode") as "monthly" | "refill",
    range: String(_.get(req, "query.range")),
  });

  res.json({ success: true, data });
};

export const getFuelExpenseById = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const expense = await getFuelExpenseByIdService(String(req.params.id), req.user.id);
  res.json({ success: true, data: expense });
};

export const updateFuelExpense = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const expense = await updateFuelExpenseService(String(req.params.id), req.user.id, req.body);
  res.json({ success: true, data: expense });
};

export const deleteFuelExpense = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  await deleteFuelExpenseService(String(req.params.id), req.user.id);
  res.json({ success: true, message: "Fuel expense record deleted successfully" });
};
