import { Router } from "express";
import {
  createVehicle,
  getVehicles,
  getDefaultVehicle,
  getVehicleById,
  getDefaultFuelGauge,
  getFuelGaugeById,
  updateVehicle,
  updateVehicleOdometer,
  getVehicleOdometerLogs,
  triggerMonthlyOdometerSnapshotCron,
  setDefaultVehicle,
  deleteVehicle,
} from "../controllers/vehicleController";
import { authenticateJwt, authenticateJwtOrWidgetToken } from "../middleware/authMiddleware";
import { requireCronSecret } from "../middleware/cronMiddleware";
import { asyncHandler } from "../middleware/asyncHandler";
import { validateRequest } from "../middleware/validateRequest";
import {
  createVehicleSchema,
  updateVehicleSchema,
  updateOdometerSchema,
  vehicleIdParamSchema,
} from "../validations/vehicleValidation";

const router = Router();

// Cron endpoint for monthly odometer boundary snapshots (1:00 AM PKT on 1st of month)
router.get("/cron/monthly-snapshot", requireCronSecret, asyncHandler(triggerMonthlyOdometerSnapshotCron));

// Endpoints accessible by both web JWT and Android Widget Token
router.get("/", authenticateJwtOrWidgetToken, asyncHandler(getVehicles));
router.get("/default/fuel-gauge", authenticateJwtOrWidgetToken, asyncHandler(getDefaultFuelGauge));
router.get(
  "/:id/fuel-gauge",
  authenticateJwtOrWidgetToken,
  validateRequest(vehicleIdParamSchema),
  asyncHandler(getFuelGaugeById)
);
router.patch(
  "/:id/odometer",
  authenticateJwtOrWidgetToken,
  validateRequest(updateOdometerSchema),
  asyncHandler(updateVehicleOdometer)
);

// Standard JWT-only vehicle management endpoints
router.use(authenticateJwt);

router.post("/", validateRequest(createVehicleSchema), asyncHandler(createVehicle));
router.get("/default", asyncHandler(getDefaultVehicle));
router.get("/:id", validateRequest(vehicleIdParamSchema), asyncHandler(getVehicleById));
router.get("/:id/odometer-logs", validateRequest(vehicleIdParamSchema), asyncHandler(getVehicleOdometerLogs));
router.put("/:id", validateRequest(updateVehicleSchema), asyncHandler(updateVehicle));
router.patch("/:id/default", validateRequest(vehicleIdParamSchema), asyncHandler(setDefaultVehicle));
router.delete("/:id", validateRequest(vehicleIdParamSchema), asyncHandler(deleteVehicle));

export default router;
