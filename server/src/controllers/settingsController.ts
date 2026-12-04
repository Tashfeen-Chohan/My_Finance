import { Response } from "express";
import { AuthRequest } from "../middleware/authMiddleware";
import {
  getUserSettings,
  updateUserSettings,
  getWidgetTokenStatus,
  generateWidgetToken,
  revokeWidgetToken,
} from "../services/settingsService";
import { UnauthorizedError } from "../errors/ApiError";

export const getSettings = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const settings = await getUserSettings(req.user.id);
  res.json({ success: true, data: settings });
};

export const updateSettings = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const updated = await updateUserSettings(req.user.id, req.body);
  res.json({ success: true, data: updated });
};

export const getWidgetToken = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const status = await getWidgetTokenStatus(req.user.id);
  res.json({ success: true, data: status });
};

export const createWidgetToken = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const result = await generateWidgetToken(req.user.id);
  res.status(201).json({ success: true, data: result });
};

export const deleteWidgetToken = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  await revokeWidgetToken(req.user.id);
  res.json({ success: true, message: "Widget token revoked" });
};
