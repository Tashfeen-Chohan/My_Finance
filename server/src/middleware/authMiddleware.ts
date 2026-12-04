import { Request, Response, NextFunction } from "express";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { User } from "../models/User";
import { logger } from "../utils/logger";

export function hashWidgetToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export const authenticateJwtOrWidgetToken = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const headerWidgetToken = req.headers["x-widget-token"];
  const bearerToken = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.split(" ")[1]
    : undefined;

  const rawWidgetToken =
    typeof headerWidgetToken === "string" && headerWidgetToken.trim()
      ? headerWidgetToken.trim()
      : bearerToken?.startsWith("rlw_")
        ? bearerToken
        : undefined;

  if (!rawWidgetToken) {
    authenticateJwt(req, res, next);
    return;
  }

  try {
    const tokenHash = hashWidgetToken(rawWidgetToken);
    const user = await User.findOne({ widgetTokenHash: tokenHash, isDeleted: false }).lean();
    if (!user) {
      res.status(401).json({ success: false, error: "Invalid or revoked widget token" });
      return;
    }

    req.user = {
      id: user._id.toString(),
      googleId: user.googleId,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
    };
    next();
  } catch (error) {
    logger.warn(`[Auth] Widget token check failed: ${(error as Error)?.message || error}`);
    res.status(500).json({ success: false, error: "Widget authentication failed" });
  }
};

export interface AuthenticatedUser {
  id: string;
  googleId: string;
  email: string;
  name: string;
  avatarUrl?: string;
}

export interface AuthRequest extends Request {
  user?: AuthenticatedUser;
}

export const authenticateJwt = (req: AuthRequest, res: Response, next: NextFunction): void => {
  try {
    let token: string | undefined;

    // Prioritize Authorization header for SPA client requests
    if (req.headers.authorization?.startsWith("Bearer ")) {
      token = req.headers.authorization.split(" ")[1];
    }

    // Fallback to HTTP-only cookie if no Bearer header token is present
    if (!token && (req.cookies?.token || req.cookies?.accessToken)) {
      token = req.cookies.token || req.cookies.accessToken;
    }

    if (!token) {
      res.status(401).json({ success: false, error: "Access token missing" });
      return;
    }

    const secret = process.env.JWT_SECRET || "dev-jwt-access-secret";

    const decoded = jwt.verify(token, secret) as AuthenticatedUser;
    req.user = decoded;
    return next();
  } catch (error) {
    if ((error as Error)?.name === "TokenExpiredError") {
      logger.warn(`[Auth] Token expired for request ${req.method} ${req.originalUrl}`);
    } else {
      logger.warn(`[Auth] Invalid token for request ${req.method} ${req.originalUrl}: ${(error as Error)?.message || error}`);
    }
    res.status(401).json({ success: false, error: "Invalid or expired access token" });
  }
};
