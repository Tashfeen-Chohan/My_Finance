import { Router } from "express";
import {
  getPublicKey,
  getSettings,
  subscribe,
  unsubscribe,
  updateSchedule,
  sendTest,
  triggerCron,
} from "../controllers/notificationController";
import { authenticateJwt } from "../middleware/authMiddleware";
import { requireCronSecret } from "../middleware/cronMiddleware";
import { asyncHandler } from "../middleware/asyncHandler";
import { validateRequest } from "../middleware/validateRequest";
import {
  subscribePushSchema,
  unsubscribePushSchema,
  updateScheduleSchema,
} from "../validations/notificationValidation";

const router = Router();

// Public & Cron endpoints
router.get("/vapid-public-key", asyncHandler(getPublicKey));
router.get("/cron", requireCronSecret, asyncHandler(triggerCron));

// Authenticated user endpoints
router.use(authenticateJwt);
router.get("/settings", asyncHandler(getSettings));
router.post("/subscribe", validateRequest(subscribePushSchema), asyncHandler(subscribe));
router.post("/unsubscribe", validateRequest(unsubscribePushSchema), asyncHandler(unsubscribe));
router.patch("/schedule", validateRequest(updateScheduleSchema), asyncHandler(updateSchedule));
router.post("/test", asyncHandler(sendTest));

export default router;

