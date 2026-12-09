"use client";

import React, { useEffect, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Bell, Fuel, Gauge, History, Navigation, Settings2 } from "lucide-react";
import { DEFAULT_PREFERENCES } from "@/constants/preferences";
import { FuelReminderCardSkeleton } from "@/components/skeletons";

function formatRefillAge(dateValue, nowMs) {
  if (!dateValue) return "—";
  const refillDate = new Date(dateValue);
  if (Number.isNaN(refillDate.getTime())) return "—";
  const diffDays = Math.max(0, Math.floor((nowMs - refillDate.getTime()) / (1000 * 60 * 60 * 24)));
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "1d ago";
  return `${diffDays}d ago`;
}

export function FuelReminderCard({
  expenses = [],
  vehicles = [],
  preferences = DEFAULT_PREFERENCES,
  isLoading = false,
  compactOnMobile = false,
  onOpenPreferences,
  onOpenNotifications,
  onUpdateOdometer,
  onOpenOdometerHistory,
}) {
  const [nowMs] = useState(() => Date.now());
  const [hasEntered, setHasEntered] = useState(false);
  const [animatedPercent, setAnimatedPercent] = useState(0);
  const gaugeRef = useRef(null);
  const animatedPercentRef = useRef(0);

  const latestRefill = expenses.find((item) => !item.isLocked && item.isFullTank);
  const activeVehicle = latestRefill
    ? vehicles.find((v) => (v.id || v._id) === latestRefill.vehicleId) ||
      vehicles.find((v) => v.isDefault) ||
      vehicles[0] ||
      null
    : null;

  const fullTankDistance = Number(preferences?.fullTankDistance) || DEFAULT_PREFERENCES.fullTankDistance;
  const reserveDistance = Number(preferences?.reserveDistance) || DEFAULT_PREFERENCES.reserveDistance;
  const refillOdometer = Number(latestRefill?.odometer || 0);
  const vehicleOdometer = Number(activeVehicle?.currentOdometer ?? refillOdometer);
  const liveOdometer = Math.max(refillOdometer, vehicleOdometer);
  const kmDriven = Math.max(0, liveOdometer - refillOdometer);
  const kmRemaining = Math.max(0, fullTankDistance - kmDriven);
  const fuelPercent = latestRefill
    ? Math.max(0, Math.min(100, Math.round((kmRemaining / fullTankDistance) * 100)))
    : 0;

  const isReadyToObserve = !isLoading && Boolean(latestRefill);

  useEffect(() => {
    if (!isReadyToObserve || hasEntered) return;
    const el = gaugeRef.current;
    if (!el) return;

    if (typeof IntersectionObserver === "undefined") {
      const raf = requestAnimationFrame(() => setHasEntered(true));
      return () => cancelAnimationFrame(raf);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          requestAnimationFrame(() => setHasEntered(true));
          observer.disconnect();
        }
      },
      { threshold: 0.5 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [isReadyToObserve, hasEntered]);

  // Animate percentage counter smoothly in sync with the gauge sweep
  useEffect(() => {
    if (!hasEntered || !isReadyToObserve) return;
    const startVal = animatedPercentRef.current;
    const endVal = fuelPercent;
    if (startVal === endVal) return;

    const duration = 1500;
    const startTime = performance.now();
    let rafId;

    const tick = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startVal + (endVal - startVal) * eased);
      animatedPercentRef.current = current;
      setAnimatedPercent(current);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [hasEntered, isReadyToObserve, fuelPercent]);

  if (isLoading) {
    return <FuelReminderCardSkeleton />;
  }

  if (!latestRefill) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-muted-foreground mb-3">
            <Fuel className="h-5 w-5" />
          </div>
          <h3 className="text-sm font-semibold text-foreground">Live Fuel Gauge</h3>
          <p className="text-xs text-muted-foreground max-w-md mx-auto mt-1 mb-4">
            Log an unlocked Full Tank refill with an odometer reading to activate your real-time fuel gauge and reserve alerts.
          </p>
          <Button variant="outline" size="sm" onClick={onOpenPreferences} className="gap-2 text-xs">
            <Settings2 className="h-3.5 w-3.5" />
            Range Preferences ({preferences?.fullTankDistance || DEFAULT_PREFERENCES.fullTankDistance} km / {preferences?.reserveDistance || DEFAULT_PREFERENCES.reserveDistance} km)
          </Button>
        </CardContent>
      </Card>
    );
  }

  const unit = activeVehicle?.mileageUnit || "km";
  const reserveTriggerDistance = Math.max(1, fullTankDistance - reserveDistance);

  const expectedReserveOdometer = refillOdometer + reserveTriggerDistance;
  const expectedEmptyOdometer = refillOdometer + fullTankDistance;

  const kmToReserve = Math.max(0, expectedReserveOdometer - liveOdometer);
  const reserveZonePercent = Math.max(0, Math.min(100, (reserveDistance / fullTankDistance) * 100));

  const isEmpty = kmRemaining <= 0;
  const isReserve = !isEmpty && kmRemaining <= reserveDistance;

  const statusConfig = isEmpty
    ? {
        label: "Empty / Refill Now",
        badgeClass: "bg-destructive/15 text-destructive border-destructive/30",
        strokeColor: "stroke-destructive",
        textColor: "text-destructive",
        barColor: "bg-destructive",
        glowColor: "drop-shadow-[0_0_8px_rgba(239,68,68,0.45)]",
      }
    : isReserve
      ? {
          label: "Reserve Zone",
          badgeClass: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
          strokeColor: "stroke-amber-500",
          textColor: "text-amber-600 dark:text-amber-400",
          barColor: "bg-amber-500",
          glowColor: "drop-shadow-[0_0_8px_rgba(245,158,11,0.45)]",
        }
      : {
          label: "Healthy Range",
          badgeClass: "bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30",
          strokeColor: "stroke-teal-500",
          textColor: "text-teal-600 dark:text-teal-400",
          barColor: "bg-teal-500",
          glowColor: "drop-shadow-[0_0_8px_rgba(20,184,166,0.4)]",
        };

  // Semi-circle SVG arc math (180 degrees from left E to right F)
  const displayPercent = hasEntered ? fuelPercent : 0;
  const radius = 84;
  const cx = 110;
  const cy = 104;
  const circumference = Math.PI * radius;
  const fuelDashOffset = circumference * (1 - displayPercent / 100);
  const reserveArcLength = circumference * (reserveZonePercent / 100);

  // Needle rotation from 0deg (left E) to 180deg (right F)
  const needleRotationDeg = (displayPercent / 100) * 180;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="p-4 sm:p-5 pb-4 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5 space-y-0">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center justify-between sm:justify-start gap-2 flex-wrap">
            <CardTitle className="text-base font-semibold flex items-center gap-2 truncate">
              <Fuel className="h-4 w-4 text-teal-500 shrink-0" />
              Live Fuel Gauge
            </CardTitle>
            <Badge variant="outline" className={`text-[10px] font-medium shrink-0 ${statusConfig.badgeClass}`}>
              {statusConfig.label}
            </Badge>
            {activeVehicle?.name && (
              <span className="text-xs text-muted-foreground hidden sm:inline truncate">
                • {activeVehicle.name}
              </span>
            )}
          </div>
          <CardDescription className="text-xs truncate">
            {activeVehicle?.name ? <span className="sm:hidden font-medium text-foreground/80">{activeVehicle.name} • </span> : null}
            Full tank at <span className="tabular-nums font-medium">{refillOdometer.toLocaleString()} {unit}</span>
            {latestRefill.stationName ? ` • ${latestRefill.stationName}` : ""}
          </CardDescription>
        </div>

        {(onUpdateOdometer || onOpenOdometerHistory || onOpenPreferences || onOpenNotifications) && (
          <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
            {onUpdateOdometer && (
              <Button
                variant="default"
                size="sm"
                onClick={() => onUpdateOdometer(activeVehicle)}
                className="gap-1.5 text-xs flex-1 sm:flex-initial h-9 sm:h-8"
              >
                <Gauge className="h-3.5 w-3.5" />
                <span>Update Odometer</span>
              </Button>
            )}
            {onOpenOdometerHistory && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onOpenOdometerHistory(activeVehicle)}
                className="h-9 sm:h-8 px-2.5 shrink-0"
                title="Odometer History"
                aria-label="Odometer History"
              >
                <History className="h-3.5 w-3.5" />
              </Button>
            )}
            {onOpenNotifications && (
              <Button
                variant="outline"
                size="sm"
                onClick={onOpenNotifications}
                className={`gap-1.5 text-xs shrink-0 h-9 sm:h-8 px-2.5 ${compactOnMobile ? "hidden sm:inline-flex" : ""}`}
                title="Odometer Push Reminders"
                aria-label="Odometer Push Reminders"
              >
                <Bell className="h-3.5 w-3.5" />
              </Button>
            )}
            {onOpenPreferences && (
              <Button
                variant="outline"
                size="sm"
                onClick={onOpenPreferences}
                className={`gap-1.5 text-xs shrink-0 h-9 sm:h-8 px-3 ${compactOnMobile ? "hidden sm:inline-flex" : ""}`}
              >
                <Settings2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Settings</span>
              </Button>
            )}
          </div>
        )}
      </CardHeader>

      <CardContent className="p-4 sm:p-5 space-y-4 sm:space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Modern Semi-Circular Instrument Cluster Gauge */}
          <div
            ref={gaugeRef}
            className="lg:col-span-5 relative flex flex-col items-center justify-center rounded-2xl border border-border/70 bg-gradient-to-b from-secondary/40 via-secondary/20 to-background p-4 sm:p-5 shadow-inner"
          >
            <div className={`relative w-full ${compactOnMobile ? "max-w-[210px] sm:max-w-[260px]" : "max-w-[260px]"}`}>
              <svg viewBox="0 0 220 132" className="w-full h-auto overflow-visible" aria-label={`Fuel gauge at ${fuelPercent}%`}>
                <defs>
                  <linearGradient id="fuelGaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#ef4444" />
                    <stop offset="25%" stopColor="#f59e0b" />
                    <stop offset="55%" stopColor="#14b8a6" />
                    <stop offset="100%" stopColor="#10b981" />
                  </linearGradient>
                </defs>

                {/* Subtle Outer Bezel Arc */}
                <path
                  d={`M ${cx - (radius + 12)} ${cy} A ${radius + 12} ${radius + 12} 0 0 1 ${cx + (radius + 12)} ${cy}`}
                  fill="none"
                  className="stroke-border/60"
                  strokeWidth="1.5"
                />

                {/* Radial Tick Marks (E, 1/4, 1/2, 3/4, F + minor ticks) */}
                {[0, 12.5, 25, 37.5, 50, 62.5, 75, 87.5, 100].map((tick) => {
                  const isMajor = tick % 25 === 0;
                  const angleRad = ((-180 + (tick / 100) * 180) * Math.PI) / 180;
                  const innerR = radius + (isMajor ? 2 : 4);
                  const outerR = radius + 9;
                  return (
                    <line
                      key={tick}
                      x1={cx + innerR * Math.cos(angleRad)}
                      y1={cy + innerR * Math.sin(angleRad)}
                      x2={cx + outerR * Math.cos(angleRad)}
                      y2={cy + outerR * Math.sin(angleRad)}
                      className={isMajor ? "stroke-foreground/50" : "stroke-muted-foreground/30"}
                      strokeWidth={isMajor ? "2" : "1"}
                      strokeLinecap="round"
                    />
                  );
                })}

                {/* Background Track Arc */}
                <path
                  d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
                  fill="none"
                  className="stroke-secondary stroke-[13] sm:stroke-[10]"
                  strokeLinecap="round"
                />

                {/* Reserve Zone Highlight on Left (E side) */}
                <path
                  d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
                  fill="none"
                  className="stroke-amber-500/25 stroke-[13] sm:stroke-[10]"
                  strokeLinecap="round"
                  strokeDasharray={`${reserveArcLength} ${circumference}`}
                />

                {/* Active Fuel Arc */}
                <path
                  d={`M ${cx - radius} ${cy} A ${radius} ${radius} 0 0 1 ${cx + radius} ${cy}`}
                  fill="none"
                  stroke={isEmpty ? "#ef4444" : isReserve ? "#f59e0b" : "url(#fuelGaugeGradient)"}
                  className={`${statusConfig.glowColor} stroke-[13] sm:stroke-[10] transition-[stroke-dashoffset] duration-[1500ms] ease-out`}
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={fuelDashOffset}
                />

                {/* Tapered Needle (rotates smoothly along true arc) */}
                <line
                  x1={cx}
                  y1={cy}
                  x2={cx - (radius - 14)}
                  y2={cy}
                  style={{
                    transform: `rotate(${needleRotationDeg}deg)`,
                    transformOrigin: `${cx}px ${cy}px`,
                  }}
                  className="stroke-foreground transition-transform duration-[1500ms] ease-out"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                {/* Metallic Center Pivot Hub */}
                <circle cx={cx} cy={cy} r="7.5" className="fill-secondary stroke-border" strokeWidth="2" />
                <circle cx={cx} cy={cy} r="3.5" className="fill-foreground" />

                {/* E / 1/2 / F Labels */}
                <text x={cx - radius - 4} y={cy + 18} textAnchor="middle" className="fill-destructive text-[11px] font-bold">
                  E
                </text>
                <text x={cx} y={cy - radius - 16} textAnchor="middle" className="fill-muted-foreground text-[10px] font-semibold">
                  1/2
                </text>
                <text x={cx + radius + 4} y={cy + 18} textAnchor="middle" className="fill-teal-500 text-[11px] font-bold">
                  F
                </text>
              </svg>

              {/* Center Digital Cluster Readout */}
              <div className="text-center -mt-3 space-y-1">
                <div className={`text-3xl font-bold tracking-tight tabular-nums ${statusConfig.textColor}`}>
                  {animatedPercent}%
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background/80 px-3 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                  <span className={`h-1.5 w-1.5 rounded-full ${statusConfig.barColor}`} />
                  {kmRemaining.toLocaleString()} {unit} remaining
                </div>
                {compactOnMobile && (
                  <p className="sm:hidden text-[11px] text-muted-foreground tabular-nums pt-1">
                    Odometer: <span className="font-semibold text-foreground">{liveOdometer.toLocaleString()} {unit}</span>
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Digital LED Fuel Bar & Odometer Targets */}
          <div className={`lg:col-span-7 space-y-4 ${compactOnMobile ? "hidden sm:block" : ""}`}>
            {/* 10-Segment Digital Fuel Bar */}
            <div className="rounded-xl border border-border/70 bg-secondary/20 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs gap-2 flex-wrap">
                <span className="text-muted-foreground font-medium">
                  Driven:{" "}
                  <span className="text-foreground tabular-nums font-semibold">
                    {kmDriven.toLocaleString()} / {fullTankDistance.toLocaleString()} {unit}
                  </span>
                </span>
                <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium tabular-nums">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  {isEmpty
                    ? "Empty target passed"
                    : isReserve
                      ? `In reserve (${kmRemaining} ${unit} left)`
                      : `${kmToReserve.toLocaleString()} ${unit} to reserve`}
                </span>
              </div>

              <div className="grid grid-cols-10 gap-1.5" aria-label="Segmented fuel level bar">
                {Array.from({ length: 10 }, (_, idx) => {
                  const segmentThreshold = (idx + 1) * 10;
                  const isLit = displayPercent >= segmentThreshold - 5 && displayPercent > 0;
                  const isReserveSegment = segmentThreshold <= Math.max(20, Math.round(reserveZonePercent));
                  const litClass = isEmpty
                    ? "bg-destructive/30"
                    : isLit
                      ? isReserveSegment
                        ? "bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.45)]"
                        : "bg-teal-500 shadow-[0_0_8px_rgba(20,184,166,0.4)]"
                      : "bg-secondary";
                  return (
                    <div
                      key={idx}
                      style={{ transitionDelay: `${idx * 80}ms` }}
                      className={`h-3 rounded-sm transition-all duration-700 ease-out ${litClass}`}
                    />
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-[10px] font-semibold text-muted-foreground">
                <span className="text-destructive">E</span>
                <span>RESERVE ({reserveDistance} {unit})</span>
                <span className="text-teal-500">F</span>
              </div>
            </div>

            {/* Target Odometer Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-border bg-secondary/30 p-3.5">
                <p className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5">
                  <Gauge className="h-3.5 w-3.5 text-teal-500" />
                  Current Odometer
                </p>
                <p className="text-base font-bold text-foreground tabular-nums mt-1">
                  {liveOdometer.toLocaleString()} {unit}
                </p>
                <p className="text-[11px] text-muted-foreground tabular-nums mt-0.5">
                  +{kmDriven.toLocaleString()} {unit} since refill
                </p>
              </div>

              <div className="rounded-xl border border-border bg-secondary/30 p-3.5">
                <p className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                  Expected Reserve
                </p>
                <p className="text-base font-bold text-foreground tabular-nums mt-1">
                  {expectedReserveOdometer.toLocaleString()} {unit}
                </p>
                <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium tabular-nums mt-0.5">
                  {isReserve || isEmpty ? "Reserve reached" : `In ${kmToReserve.toLocaleString()} ${unit}`}
                </p>
              </div>

              <div className="rounded-xl border border-border bg-secondary/30 p-3.5">
                <p className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5">
                  <Navigation className="h-3.5 w-3.5 text-destructive" />
                  Expected Empty
                </p>
                <p className="text-base font-bold text-foreground tabular-nums mt-1">
                  {expectedEmptyOdometer.toLocaleString()} {unit}
                </p>
                <p className="text-[11px] text-destructive font-medium tabular-nums mt-0.5">
                  {isEmpty ? "Refill overdue" : `In ${kmRemaining.toLocaleString()} ${unit}`}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Last Full Tank & Range Footer */}
        <div className={`flex items-center justify-between gap-3 flex-wrap pt-3 border-t border-border/60 ${compactOnMobile ? "hidden sm:flex" : ""}`}>
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-muted-foreground shrink-0">
              <Fuel className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-muted-foreground truncate">Last Full Tank</p>
              <p className="text-xs sm:text-sm font-semibold tabular-nums">
                {formatRefillAge(latestRefill.date, nowMs)}
              </p>
            </div>
          </div>

          <div className="text-right">
            <p className="text-[11px] text-muted-foreground">Configured Range</p>
            <p className="text-xs font-medium tabular-nums text-foreground">
              {fullTankDistance.toLocaleString()} {unit} tank • {reserveDistance.toLocaleString()} {unit} reserve
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
