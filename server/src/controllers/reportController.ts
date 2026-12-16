import { Request, Response } from "express";
import _ from "lodash";
import { AuthRequest } from "../middleware/authMiddleware";
import {
  gatherMonthlyAnalytics,
  generateMonthlyReportPdf,
  resolveTargetMonth,
  runMonthlyReportCron,
} from "../services/monthlyReportService";
import { UnauthorizedError } from "../errors/ApiError";

export const triggerMonthlyReportCron = async (req: Request, res: Response): Promise<void> => {
  const month = _.get(req, "query.month") as string | undefined;
  const previewOnly = _.get(req, "query.preview") === "true";
  const result = await runMonthlyReportCron({ month, previewOnly });

  if (previewOnly && result.html) {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(result.html);
    return;
  }

  res.json({ success: true, data: result });
};

export const downloadMonthlyReportPdf = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const vehicleId = String(_.get(req, "query.vehicleId"));
  const month = _.get(req, "query.month") as string | undefined;
  const { year, monthIndex, monthKey } = resolveTargetMonth(month);

  const analytics = await gatherMonthlyAnalytics(req.user.id, vehicleId, year, monthIndex);
  const pdfBuffer = await generateMonthlyReportPdf(analytics);
  const filename = `rideledger-report-${monthKey}.pdf`;

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="${filename}"`);
  res.send(pdfBuffer);
};
