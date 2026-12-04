import { Request, Response } from "express";
import { AuthRequest } from "../middleware/authMiddleware";
import {
  getVapidPublicKey,
  upsertSubscription,
  removeSubscription,
  getSubscriptionSettings,
  updateReminderSchedule,
  sendPushToUser,
  runScheduledReminders,
} from "../services/notificationService";
import { UnauthorizedError } from "../errors/ApiError";

export const getPublicKey = async (_req: Request, res: Response): Promise<void> => {
  const publicKey = getVapidPublicKey();
  res.json({ success: true, data: { publicKey } });
};

export const getSettings = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const settings = await getSubscriptionSettings(req.user.id);
  res.json({ success: true, data: settings });
};

export const subscribe = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const { subscription, reminderTimes, timezone } = req.body;
  await upsertSubscription(req.user.id, {
    subscription,
    reminderTimes,
    timezone,
    userAgent: req.headers["user-agent"],
  });
  const settings = await getSubscriptionSettings(req.user.id);
  res.status(201).json({ success: true, data: settings });
};

export const unsubscribe = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  await removeSubscription(req.user.id, req.body.endpoint);
  const settings = await getSubscriptionSettings(req.user.id);
  res.json({ success: true, data: settings });
};

export const updateSchedule = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const settings = await updateReminderSchedule(req.user.id, req.body);
  res.json({ success: true, data: settings });
};

export const sendTest = async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.user) throw UnauthorizedError();
  const result = await sendPushToUser(req.user.id);
  res.json({ success: true, data: result });
};

export const triggerCron = async (req: Request, res: Response): Promise<void> => {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.authorization;
  const headerSecret = req.headers["x-cron-secret"];
  const querySecret = req.query.secret;

  const isAuthorized =
    cronSecret &&
    (authHeader === `Bearer ${cronSecret}` ||
      headerSecret === cronSecret ||
      querySecret === cronSecret);

  if (!isAuthorized) {
    throw UnauthorizedError("Invalid cron secret");
  }

  const result = await runScheduledReminders();
  res.json({ success: true, data: result });
};

