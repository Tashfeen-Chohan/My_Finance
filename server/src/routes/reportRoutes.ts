import { Router } from "express";
import { downloadMonthlyReportPdf, triggerMonthlyReportCron } from "../controllers/reportController";
import { authenticateJwt } from "../middleware/authMiddleware";
import { requireCronSecret } from "../middleware/cronMiddleware";
import { asyncHandler } from "../middleware/asyncHandler";
import { validateRequest } from "../middleware/validateRequest";
import { monthlyReportPdfQuerySchema } from "../validations/reportValidation";

const router = Router();

router.get("/cron", requireCronSecret, asyncHandler(triggerMonthlyReportCron));
router.get("/monthly/pdf", authenticateJwt, validateRequest(monthlyReportPdfQuerySchema), asyncHandler(downloadMonthlyReportPdf));

export default router;
