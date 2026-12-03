import { Router } from "express";
import {
  createVehicle,
  getVehicles,
  getDefaultVehicle,
  getVehicleById,
  updateVehicle,
  updateVehicleOdometer,
  setDefaultVehicle,
  deleteVehicle,
} from "../controllers/vehicleController";
import { authenticateJwt } from "../middleware/authMiddleware";
import { asyncHandler } from "../middleware/asyncHandler";
import { validateRequest } from "../middleware/validateRequest";
import {
  createVehicleSchema,
  updateVehicleSchema,
  updateOdometerSchema,
  vehicleIdParamSchema,
} from "../validations/vehicleValidation";

const router = Router();

router.use(authenticateJwt);

router.post("/", validateRequest(createVehicleSchema), asyncHandler(createVehicle));
router.get("/", asyncHandler(getVehicles));
router.get("/default", asyncHandler(getDefaultVehicle));
router.get("/:id", validateRequest(vehicleIdParamSchema), asyncHandler(getVehicleById));
router.put("/:id", validateRequest(updateVehicleSchema), asyncHandler(updateVehicle));
router.patch("/:id/odometer", validateRequest(updateOdometerSchema), asyncHandler(updateVehicleOdometer));
router.patch("/:id/default", validateRequest(vehicleIdParamSchema), asyncHandler(setDefaultVehicle));
router.delete("/:id", validateRequest(vehicleIdParamSchema), asyncHandler(deleteVehicle));

export default router;
