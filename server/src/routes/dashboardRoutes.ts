import { Router } from "express";
import {
  getDashboardStats,
  getDashboardRecentActivity,
  getDashboardUpcomingReminders,
  getDashboardMonthlyComparison,
} from "../controllers/dashboardController";
import { authenticateJwt } from "../middleware/authMiddleware";
import { asyncHandler } from "../middleware/asyncHandler";
import { validateRequest } from "../middleware/validateRequest";
import {
  dashboardStatsQuerySchema,
  dashboardRecentActivityQuerySchema,
  dashboardUpcomingRemindersQuerySchema,
  dashboardMonthlyComparisonQuerySchema,
} from "../validations/dashboardValidation";

const router = Router();

router.use(authenticateJwt);

router.get("/stats", validateRequest(dashboardStatsQuerySchema), asyncHandler(getDashboardStats));
router.get(
  "/recent-activity",
  validateRequest(dashboardRecentActivityQuerySchema),
  asyncHandler(getDashboardRecentActivity)
);
router.get(
  "/upcoming-reminders",
  validateRequest(dashboardUpcomingRemindersQuerySchema),
  asyncHandler(getDashboardUpcomingReminders)
);
router.get(
  "/monthly-comparison",
  validateRequest(dashboardMonthlyComparisonQuerySchema),
  asyncHandler(getDashboardMonthlyComparison)
);

export default router;
