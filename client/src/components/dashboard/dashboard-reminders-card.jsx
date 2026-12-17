"use client";

import get from "lodash/get";
import sortBy from "lodash/sortBy";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { DashboardRemindersSkeleton } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { Bell, Wrench, Droplet, Fuel, AlertTriangle } from "lucide-react";

const REMINDER_STYLE_MAP = {
  fuel_empty: {
    iconClass: "bg-destructive/10 text-destructive",
    textClass: "text-destructive",
  },
  fuel_reserve: {
    iconClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    textClass: "text-amber-600 dark:text-amber-400",
  },
  oil_change: {
    iconClass: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
    textClass: "text-sky-600 dark:text-sky-400",
  },
  service: {
    iconClass: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
    textClass: "text-sky-600 dark:text-sky-400",
  },
};

const getRemainingClass = (remainingKm, type) => {
  if (remainingKm <= 0 && type !== "fuel_reserve") return "text-destructive";
  return get(REMINDER_STYLE_MAP, `${type}.textClass`, "text-sky-600 dark:text-sky-400");
};

const formatRemainingText = (rem) => {
  if (rem.remainingKm <= 0) {
    if (rem.type === "fuel_reserve") return "In Reserve Zone";
    if (rem.type === "fuel_empty") return "Empty / Refill Now";
    return `Overdue (${Math.abs(rem.remainingKm).toLocaleString()} ${rem.unit})`;
  }
  return `In ${rem.remainingKm.toLocaleString()} ${rem.unit}`;
};

const SERVICE_TARGET_MAP = [
  { key: "nextOilChange", type: "oil_change", label: "Oil Change" },
  { key: "nextService", type: "service", label: "Service" },
];

const formatTargetRange = (rem, unit) => {
  if (rem.minOdometer && rem.maxOdometer && rem.minOdometer !== rem.maxOdometer) {
    return `${rem.minOdometer.toLocaleString()} – ${rem.maxOdometer.toLocaleString()} ${unit}`;
  }
  return `${Number(rem.targetOdometer).toLocaleString()} ${unit}`;
};

export function DashboardRemindersCard({ fuelGauge = null, isLoading = false }) {
  const unit = get(fuelGauge, "unit");
  const reminders = [];

  if (get(fuelGauge, "hasFullTankRefill")) {
    const expectedReserve = get(fuelGauge, "expectedReserveOdometer");
    const expectedEmpty = get(fuelGauge, "expectedEmptyOdometer");

    if (expectedReserve) {
      reminders.push({
        id: "fuel-reserve-target",
        type: "fuel_reserve",
        title: "Expected Reserve Odometer",
        targetOdometer: expectedReserve,
        displayRange: `${expectedReserve.toLocaleString()} ${unit}`,
        remainingKm: get(fuelGauge, "kmToReserve", null),
        unit,
        label: "Fuel Reserve",
      });
    }
    if (expectedEmpty) {
      reminders.push({
        id: "fuel-empty-target",
        type: "fuel_empty",
        title: "Expected Tank Empty",
        targetOdometer: expectedEmpty,
        displayRange: `${expectedEmpty.toLocaleString()} ${unit}`,
        remainingKm: get(fuelGauge, "kmRemaining", null),
        unit,
        label: "Tank Empty",
      });
    }
  }

  SERVICE_TARGET_MAP.forEach(({ key, type, label }) => {
    const target = get(fuelGauge, `upcomingReminders.${key}`);
    if (!target) return;

    reminders.push({
      id: `${type}-target`,
      type,
      title: get(target, "title"),
      targetOdometer: get(target, "targetOdometer"),
      displayRange: formatTargetRange(target, unit),
      remainingKm: get(target, "kmRemaining", null),
      unit,
      label,
    });
  });

  const sortedReminders = sortBy(reminders, "targetOdometer");

  return (
    <Card className="overflow-hidden">
      <CardHeader className="p-5 pb-3.5 border-b border-border flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle className="text-base font-semibold">Upcoming Reminders</CardTitle>
          <CardDescription className="text-xs mt-0.5">Fuel range and service odometer targets</CardDescription>
        </div>
        {isLoading ? (
          <Skeleton className="h-4 w-14 rounded" />
        ) : (
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {sortedReminders.length} active
          </span>
        )}
      </CardHeader>

      <CardContent className="p-0">
        {isLoading ? (
          <DashboardRemindersSkeleton />
        ) : sortedReminders.length > 0 ? (
          <div className="divide-y divide-border">
            {sortedReminders.map((rem) => {
              const isOil = rem.type === "oil_change";
              const isFuelReserve = rem.type === "fuel_reserve";
              const isFuelEmpty = rem.type === "fuel_empty";
              const iconStyle = get(REMINDER_STYLE_MAP, `${rem.type}.iconClass`);

              return (
                <div
                  key={rem.id}
                  className="flex items-center justify-between px-5 py-3.5 gap-3 hover:bg-secondary/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${iconStyle}`}>
                      {isFuelEmpty ? (
                        <Fuel className="h-4 w-4" />
                      ) : isFuelReserve ? (
                        <AlertTriangle className="h-4 w-4" />
                      ) : isOil ? (
                        <Droplet className="h-4 w-4" />
                      ) : (
                        <Wrench className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="hidden sm:block font-medium text-sm text-foreground truncate">{rem.title}</h4>
                      <p className="font-medium text-sm text-foreground sm:font-normal sm:text-xs sm:text-muted-foreground truncate">
                        {rem.label}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-xs sm:text-sm font-semibold text-foreground tabular-nums">
                      {rem.displayRange}
                    </div>
                    {rem.remainingKm !== null && rem.remainingKm !== undefined && (
                      <p className={`text-[11px] font-medium tabular-nums mt-0.5 ${getRemainingClass(rem.remainingKm, rem.type)}`}>
                        {formatRemainingText(rem)}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center p-8 text-center">
            <Bell className="h-7 w-7 text-muted-foreground/40 mb-2" />
            <p className="text-sm font-medium text-foreground">No upcoming reminders</p>
            <p className="text-xs text-muted-foreground max-w-xs mt-1">
              Log full tank refills or set service odometer targets to see reminders here.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
