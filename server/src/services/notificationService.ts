import webpush from "web-push";
import { PushSubscription, IPushSubscription } from "../models/PushSubscription";
import { FuelExpense } from "../models/FuelExpense";
import { Preference } from "../models/Preference";
import { getDefaultVehicle } from "./vehicleService";
import { DEFAULT_FULL_TANK_DISTANCE, DEFAULT_RESERVE_DISTANCE } from "../constants/preferences";
import { BadRequestError } from "../errors/ApiError";
import { logger } from "../utils/logger";

let vapidConfigured = false;

function ensureVapidConfigured(): void {
  if (vapidConfigured) return;
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@rideledger.app";

  if (!publicKey || !privateKey) {
    throw BadRequestError("Web Push VAPID keys are not configured on the server");
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
}

export function getVapidPublicKey(): string {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  if (!publicKey) {
    throw BadRequestError("VAPID_PUBLIC_KEY is not configured on the server");
  }
  return publicKey;
}

export async function upsertSubscription(
  userId: string,
  payload: {
    subscription: { endpoint: string; keys: { p256dh: string; auth: string } };
    reminderTimes?: string[];
    timezone?: string;
    userAgent?: string;
  }
): Promise<IPushSubscription> {
  const existing = await PushSubscription.findOne({ endpoint: payload.subscription.endpoint });

  if (existing) {
    existing.userId = userId as unknown as IPushSubscription["userId"];
    existing.keys = payload.subscription.keys;
    existing.enabled = true;
    if (payload.reminderTimes && payload.reminderTimes.length > 0) {
      existing.reminderTimes = payload.reminderTimes;
    }
    if (payload.timezone) {
      existing.timezone = payload.timezone;
    }
    if (payload.userAgent) {
      existing.userAgent = payload.userAgent;
    }
    return await existing.save();
  }

  return await PushSubscription.create({
    userId,
    endpoint: payload.subscription.endpoint,
    keys: payload.subscription.keys,
    enabled: true,
    reminderTimes:
      payload.reminderTimes && payload.reminderTimes.length > 0
        ? payload.reminderTimes
        : ["09:00", "20:00"],
    timezone: payload.timezone || "UTC",
    userAgent: payload.userAgent,
  });
}

export async function removeSubscription(userId: string, endpoint: string): Promise<void> {
  await PushSubscription.deleteOne({ userId, endpoint });
}

export async function getSubscriptionSettings(userId: string) {
  const subs = await PushSubscription.find({ userId }).sort({ updatedAt: -1 }).lean();
  const primary = subs[0] || null;
  return {
    subscribed: subs.length > 0,
    subscriptionCount: subs.length,
    enabled: primary ? primary.enabled : false,
    reminderTimes: primary?.reminderTimes?.length ? primary.reminderTimes : ["09:00", "20:00"],
    timezone: primary?.timezone || "UTC",
  };
}

export async function updateReminderSchedule(
  userId: string,
  updates: { enabled?: boolean; reminderTimes?: string[]; timezone?: string }
) {
  const setFields: Record<string, unknown> = {};
  if (updates.enabled !== undefined) setFields.enabled = updates.enabled;
  if (updates.reminderTimes !== undefined) setFields.reminderTimes = updates.reminderTimes;
  if (updates.timezone !== undefined) setFields.timezone = updates.timezone;

  await PushSubscription.updateMany({ userId }, { $set: setFields });
  return await getSubscriptionSettings(userId);
}

export async function buildOdometerReminderPayload(userId: string) {
  const vehicle = await getDefaultVehicle(userId);
  if (!vehicle) {
    return {
      title: "RideLedger • Odometer Check-In",
      body: "Add a vehicle to start tracking your live fuel gauge and odometer.",
      url: "/vehicles",
      vehicleId: null,
    };
  }

  const vehicleId = vehicle._id.toString();
  const unit = vehicle.mileageUnit || "km";

  const [latestFullTank, preference] = await Promise.all([
    FuelExpense.findOne({
      userId,
      vehicleId,
      isDeleted: false,
      isLocked: false,
      isFullTank: true,
    })
      .sort({ date: -1, odometer: -1 })
      .select("odometer")
      .lean(),
    Preference.findOne({ userId, isDeleted: false }).lean(),
  ]);

  const fullTankDistance = Number(preference?.fullTankDistance) || DEFAULT_FULL_TANK_DISTANCE;
  const reserveDistance = Number(preference?.reserveDistance) || DEFAULT_RESERVE_DISTANCE;

  const vehicleOdo = Number(vehicle.currentOdometer || 0);
  const refillOdo = Number(latestFullTank?.odometer ?? vehicleOdo);
  const liveOdo = Math.max(refillOdo, vehicleOdo);

  const kmDriven = Math.max(0, liveOdo - refillOdo);
  const kmRemaining = Math.max(0, fullTankDistance - kmDriven);
  const fuelPercent = Math.max(0, Math.min(100, Math.round((kmRemaining / fullTankDistance) * 100)));

  const isEmpty = latestFullTank ? kmRemaining <= 0 : false;
  const isReserve = latestFullTank ? !isEmpty && kmRemaining <= reserveDistance : false;

  let title = `⛽ ${vehicle.name} • ${fuelPercent}% Fuel`;
  let body = `~${kmRemaining.toLocaleString()} ${unit} left • Odo: ${liveOdo.toLocaleString()} ${unit}. Reply to update odometer!`;

  if (!latestFullTank) {
    title = `🚗 ${vehicle.name} • Odometer Check-In`;
    body = `Current odometer: ${liveOdo.toLocaleString()} ${unit}. Reply with your latest reading!`;
  } else if (isEmpty) {
    title = `🚨 ${vehicle.name} • Empty / Refill Now!`;
    body = `Range passed (${liveOdo.toLocaleString()} ${unit}). Reply with odometer or tap to log refill.`;
  } else if (isReserve) {
    title = `⚠️ ${vehicle.name} • Reserve (${fuelPercent}%)`;
    body = `Only ~${kmRemaining.toLocaleString()} ${unit} left! Current odo: ${liveOdo.toLocaleString()} ${unit}. Reply to update.`;
  }

  return {
    title,
    body,
    tag: `odometer-reminder-${vehicleId}`,
    url: "/fuel?action=odometer",
    vehicleId,
    vehicleName: vehicle.name,
    currentOdometer: liveOdo,
    unit,
    fuelPercent,
    kmRemaining,
    fullTankDistance,
    reserveDistance,
  };
}

async function sendToSubscription(
  sub: IPushSubscription,
  payloadString: string
): Promise<boolean> {
  ensureVapidConfigured();
  try {
    await webpush.sendNotification(
      {
        endpoint: sub.endpoint,
        keys: sub.keys,
      },
      payloadString
    );
    return true;
  } catch (err: unknown) {
    const statusCode = (err as { statusCode?: number })?.statusCode;
    if (statusCode === 404 || statusCode === 410) {
      await PushSubscription.deleteOne({ _id: sub._id });
      logger.info(`Removed expired push subscription ${sub._id}`);
    } else {
      logger.error(`Web Push send failed for ${sub._id}: ${(err as Error).message}`);
    }
    return false;
  }
}

export async function sendPushToUser(userId: string): Promise<{ sent: number; total: number }> {
  const subs = await PushSubscription.find({ userId, enabled: true });
  if (subs.length === 0) {
    return { sent: 0, total: 0 };
  }

  const payload = await buildOdometerReminderPayload(userId);
  const payloadString = JSON.stringify(payload);

  let sent = 0;
  for (const sub of subs) {
    const ok = await sendToSubscription(sub, payloadString);
    if (ok) sent++;
  }
  return { sent, total: subs.length };
}

function getLocalDateAndMinutes(timezone: string, now: Date): { localDate: string; totalMinutes: number } {
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone || "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = formatter.formatToParts(now);
    const map: Record<string, string> = {};
    for (const p of parts) {
      map[p.type] = p.value;
    }
    const hour = Number(map.hour === "24" ? "0" : map.hour);
    const minute = Number(map.minute);
    const localDate = `${map.year}-${map.month}-${map.day}`;
    return { localDate, totalMinutes: hour * 60 + minute };
  } catch {
    const hour = now.getUTCHours();
    const minute = now.getUTCMinutes();
    const localDate = now.toISOString().slice(0, 10);
    return { localDate, totalMinutes: hour * 60 + minute };
  }
}

function parseTimeToMinutes(hhmm: string): number | null {
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

export async function runScheduledReminders(windowMinutes = 25): Promise<{
  checked: number;
  triggered: number;
}> {
  const subs = await PushSubscription.find({ enabled: true });
  const now = new Date();
  let triggered = 0;

  const userPayloadCache = new Map<string, string>();

  for (const sub of subs) {
    const times = sub.reminderTimes?.length ? sub.reminderTimes : ["09:00", "20:00"];
    const { localDate, totalMinutes } = getLocalDateAndMinutes(sub.timezone || "UTC", now);

    const matchedTime = times.find((t) => {
      const targetMins = parseTimeToMinutes(t);
      if (targetMins === null) return false;
      const diff = Math.abs(totalMinutes - targetMins);
      return diff <= windowMinutes;
    });

    if (!matchedTime) continue;

    const slotKey = `${localDate}@${matchedTime}`;
    if (sub.lastNotifiedSlot === slotKey) continue;

    const uid = sub.userId.toString();
    let payloadString = userPayloadCache.get(uid);
    if (!payloadString) {
      const payload = await buildOdometerReminderPayload(uid);
      payloadString = JSON.stringify(payload);
      userPayloadCache.set(uid, payloadString);
    }

    const ok = await sendToSubscription(sub, payloadString);
    if (ok) {
      sub.lastNotifiedSlot = slotKey;
      await sub.save();
      triggered++;
    }
  }

  return { checked: subs.length, triggered };
}

