import { Router } from "express";
import {
  createFuelExpense,
  getAllFuelExpenses,
  getFuelExpensesByVehicle,
  getFuelStats,
  getFuelMonthly,
  getFuelLogs,
  getFuelTrends,
  getFuelExpenseById,
  updateFuelExpense,
  deleteFuelExpense,
} from "../controllers/fuelExpenseController";
import { authenticateJwt } from "../middleware/authMiddleware";
import { asyncHandler } from "../middleware/asyncHandler";
import { validateRequest } from "../middleware/validateRequest";
import {
  createFuelExpenseSchema,
  updateFuelExpenseSchema,
  expenseIdParamSchema,
  fuelStatsQuerySchema,
  fuelMonthlyQuerySchema,
  fuelLogsQuerySchema,
  fuelTrendsQuerySchema,
} from "../validations/fuelExpenseValidation";

const router = Router();

router.use(authenticateJwt);

router.post("/", validateRequest(createFuelExpenseSchema), asyncHandler(createFuelExpense));
router.get("/", asyncHandler(getAllFuelExpenses));
router.get("/stats", validateRequest(fuelStatsQuerySchema), asyncHandler(getFuelStats));
router.get("/monthly", validateRequest(fuelMonthlyQuerySchema), asyncHandler(getFuelMonthly));
router.get("/trends", validateRequest(fuelTrendsQuerySchema), asyncHandler(getFuelTrends));
router.get("/logs", validateRequest(fuelLogsQuerySchema), asyncHandler(getFuelLogs));
router.get("/vehicle/:vehicleId", asyncHandler(getFuelExpensesByVehicle));
router.get("/:id", validateRequest(expenseIdParamSchema), asyncHandler(getFuelExpenseById));
router.put("/:id", validateRequest(updateFuelExpenseSchema), asyncHandler(updateFuelExpense));
router.delete("/:id", validateRequest(expenseIdParamSchema), asyncHandler(deleteFuelExpense));

export default router;
