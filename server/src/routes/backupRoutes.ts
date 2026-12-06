import { Router } from "express";
import { triggerBackupCron } from "../controllers/backupController";
import { requireCronSecret } from "../middleware/cronMiddleware";
import { asyncHandler } from "../middleware/asyncHandler";

const router = Router();

router.get("/cron", requireCronSecret, asyncHandler(triggerBackupCron));

export default router;
