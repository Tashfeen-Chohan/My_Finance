import { Router } from "express";
import { downloadMonthlyReportPdf, triggerMonthlyReportCron } from "../controllers/reportController";
import { authenticateJwt } from "../middleware/authMiddleware";
import { requireCronSecret } from "../middleware/cronMiddleware";
import { asyncHandler } from "../middleware/asyncHandler";

const router = Router();

router.get("/cron", requireCronSecret, asyncHandler(triggerMonthlyReportCron));
router.get("/monthly/pdf", authenticateJwt, asyncHandler(downloadMonthlyReportPdf));

export default router;
