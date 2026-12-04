import crypto from "crypto";
import { userRepository } from "../repositories/userRepository";
import { IUser, User } from "../models/User";
import { hashWidgetToken } from "../middleware/authMiddleware";
import { NotFoundError } from "../errors/ApiError";

export const getUserSettings = async (userId: string): Promise<IUser> => {
  const user = await userRepository.findById(userId);
  if (!user) {
    throw NotFoundError("User settings not found");
  }
  return user;
};

export const updateUserSettings = async (
  userId: string,
  updateData: {
    name?: string;
    preferences?: Partial<IUser["preferences"]>;
  }
): Promise<IUser> => {
  const user = await getUserSettings(userId);

  if (updateData.name) {
    user.name = updateData.name;
  }

  if (updateData.preferences) {
    user.preferences = {
      ...user.preferences,
      ...updateData.preferences,
    };
  }

  await user.save();
  return user;
};

export const getWidgetTokenStatus = async (userId: string) => {
  const user = await User.findOne({ _id: userId, isDeleted: false })
    .select("+widgetTokenHash widgetTokenCreatedAt")
    .lean();
  if (!user) {
    throw NotFoundError("User not found");
  }
  return {
    hasToken: Boolean(user.widgetTokenHash),
    createdAt: user.widgetTokenCreatedAt || null,
  };
};

export const generateWidgetToken = async (userId: string) => {
  const user = await getUserSettings(userId);
  const rawToken = `rlw_${crypto.randomBytes(24).toString("hex")}`;
  const now = new Date();

  user.widgetTokenHash = hashWidgetToken(rawToken);
  user.widgetTokenCreatedAt = now;
  await user.save();

  return {
    token: rawToken,
    createdAt: now,
  };
};

export const revokeWidgetToken = async (userId: string): Promise<void> => {
  const user = await getUserSettings(userId);
  user.widgetTokenHash = null;
  user.widgetTokenCreatedAt = null;
  await user.save();
};

export const SettingsService = {
  getUserSettings,
  updateUserSettings,
  getWidgetTokenStatus,
  generateWidgetToken,
  revokeWidgetToken,
};
