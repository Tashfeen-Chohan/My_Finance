import { Request, Response, NextFunction } from "express";
import { UnauthorizedError } from "../errors/ApiError";

export const requireCronSecret = (req: Request, _res: Response, next: NextFunction): void => {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.authorization;
  const headerSecret = req.headers["x-cron-secret"];
  const querySecret = req.query.secret;

  const isAuthorized =
    Boolean(cronSecret) &&
    (authHeader === `Bearer ${cronSecret}` ||
      headerSecret === cronSecret ||
      querySecret === cronSecret);

  if (!isAuthorized) {
    throw UnauthorizedError("Invalid cron secret");
  }

  next();
};
