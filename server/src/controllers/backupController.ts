import { Request, Response } from "express";
import { runDatabaseEmailBackup } from "../services/backupService";

export const triggerBackupCron = async (req: Request, res: Response): Promise<void> => {
  const previewOnly = req.query.preview === "true";
  const result = await runDatabaseEmailBackup({ previewOnly });

  if (previewOnly && result.html) {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(result.html);
    return;
  }

  res.json({ success: true, data: result });
};
