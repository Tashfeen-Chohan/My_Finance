import { Router } from "express";
import authRoutes from "./authRoutes";
import vehicleRoutes from "./vehicleRoutes";
import fuelExpenseRoutes from "./fuelExpenseRoutes";
import maintenanceRoutes from "./maintenanceRoutes";
import dashboardRoutes from "./dashboardRoutes";
import settingsRoutes from "./settingsRoutes";
import preferenceRoutes from "./preferenceRoutes";
import notificationRoutes from "./notificationRoutes";
import backupRoutes from "./backupRoutes";
import reportRoutes from "./reportRoutes";

const router = Router();

router.use("/auth", authRoutes);
router.use("/vehicles", vehicleRoutes);
router.use("/fuel-expenses", fuelExpenseRoutes);
router.use("/maintenance", maintenanceRoutes);
router.use("/dashboard", dashboardRoutes);
router.use("/settings", settingsRoutes);
router.use("/preferences", preferenceRoutes);
router.use("/notifications", notificationRoutes);
router.use("/backup", backupRoutes);
router.use("/reports", reportRoutes);

export default router;
