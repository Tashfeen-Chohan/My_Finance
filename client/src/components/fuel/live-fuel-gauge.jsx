"use client";

import React, { useEffect, useRef, useState } from "react";
import get from "lodash/get";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Bell, Droplet, Fuel, Gauge, History, MapPin, Navigation, Settings2, Wrench } from "lucide-react";
import { LiveFuelGaugeSkeleton } from "@/components/skeletons";

const SERVICE_REMINDER_CARDS = [
  {
    key: "nextOilChange",
    label: "Next Oil Change",
    icon: Droplet,
    iconClass: "text-teal-500",
    healthyClass: "text-teal-600 dark:text-teal-400",
  },
  {
    key: "nextService",
    label: "Next Service",
    icon: Wrench,
    iconClass: "text-sky-500",
    healthyClass: "text-sky-600 dark:text-sky-400",
  },
];

function formatReminderRange(rem, unit) {
  if (!rem) return "Not set";
  if (rem.minOdometer && rem.maxOdometer && rem.minOdometer !== rem.maxOdometer) {
    return `${rem.minOdometer.toLocaleString()} – ${rem.maxOdometer.toLocaleString()} ${unit}`;
  }
  return `${Number(rem.targetOdometer || 0).toLocaleString()} ${unit}`;
}

const STATUS_STYLE_MAP = {
  empty: {
    badgeClass: "bg-destructive/15 text-destructive border-destructive/30",
    ambientClass: "from-destructive/[0.07] via-secondary/20 to-background",
    strokeColor: "stroke-destructive",
    textColor: "text-destructive",
    barColor: "bg-destructive",
    glowColor: "drop-shadow-[0_0_8px_rgba(239,68,68,0.45)]",
  },
  reserve: {
    badgeClass: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
    ambientClass: "from-amber-500/[0.07] via-secondary/20 to-background",
    strokeColor: "stroke-amber-500",
    textColor: "text-amber-600 dark:text-amber-400",
    barColor: "bg-amber-500",
    glowColor: "drop-shadow-[0_0_8px_rgba(245,158,11,0.45)]",
  },
  moderate: {
    badgeClass: "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30",
    ambientClass: "from-sky-500/[0.06] via-secondary/20 to-background",
    strokeColor: "stroke-sky-500",
    textColor: "text-sky-600 dark:text-sky-400",
    barColor: "bg-sky-500",
    glowColor: "drop-shadow-[0_0_8px_rgba(14,165,233,0.4)]",
  },
  good: {
    badgeClass: "bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30",
    ambientClass: "from-teal-500/[0.06] via-secondary/20 to-background",
    strokeColor: "stroke-teal-500",
    textColor: "text-teal-600 dark:text-teal-400",
    barColor: "bg-teal-500",
    glowColor: "drop-shadow-[0_0_8px_rgba(20,184,166,0.4)]",
  },
  full: {
    badgeClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
    ambientClass: "from-emerald-500/[0.06] via-secondary/20 to-background",
    strokeColor: "stroke-emerald-500",
    textColor: "text-emerald-600 dark:text-emerald-400",
    barColor: "bg-emerald-500",
    glowColor: "drop-shadow-[0_0_8px_rgba(16,185,129,0.45)]",
  },
};

function formatRefillAge(dateValue, nowMs) {
  if (!dateValue) return "—";
  const refillDate = new Date(dateValue);
  if (Number.isNaN(refillDate.getTime())) return "—";
  const diffDays = Math.max(0, Math.floor((nowMs - refillDate.getTime()) / (1000 * 60 * 60 * 24)));
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "1d ago";
  return `${diffDays}d ago`;
}

export function LiveFuelGauge({
  gauge = null,
  isLoading = false,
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

  const hasFullTankRefill = Boolean(get(gauge, "hasFullTankRefill"));
  const fuelPercent = get(gauge, "fuelPercent", 0);
  const isReadyToObserve = !isLoading && hasFullTankRefill;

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

  const showActions = Boolean(
    onUpdateOdometer || onOpenOdometerHistory || onOpenPreferences || onOpenNotifications
  );

  if (isLoading) {
    return <LiveFuelGaugeSkeleton showActions={showActions} />;
  }

  if (!hasFullTankRefill) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-muted-foreground mb-3">
            <Gauge className="h-5 w-5" />
          </div>
          <h3 className="text-sm font-semibold text-foreground">Digital Meter</h3>
          <p className="text-xs text-muted-foreground max-w-md mx-auto mt-1 mb-4">
            Log an unlocked Full Tank refill with an odometer reading to activate your real-time digital meter and reserve alerts.
          </p>
          {onOpenPreferences && gauge && (
            <Button variant="outline" size="sm" onClick={onOpenPreferences} className="gap-2 text-xs">
              <Settings2 className="h-3.5 w-3.5" />
              Range Preferences ({gauge.fullTankDistance} {gauge.unit} / {gauge.reserveDistance} {gauge.unit})
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  const {
    vehicleName,
    unit,
    currentOdometer: liveOdometer,
    refillOdometer,
    refillDate,
    stationName,
    fullTankDistance,
    reserveDistance,
    kmDriven,
    kmToReserve,
    kmRemaining,
    expectedReserveOdometer,
    expectedEmptyOdometer,
    upcomingReminders,
    status,
    fuelTier,
    statusLabel,
  } = gauge;

  const reserveZonePercent = Math.max(0, Math.min(100, (reserveDistance / fullTankDistance) * 100));
  const isEmpty = status === "empty";
  const isReserve = status === "reserve";
  const statusConfig = get(STATUS_STYLE_MAP, fuelTier, STATUS_STYLE_MAP.good);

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

  const serviceCards = SERVICE_REMINDER_CARDS.map((card) => {
    const rem = get(upcomingReminders, card.key, null);
    const remKm = get(rem, "kmRemaining", 0);
    return {
      ...card,
      value: formatReminderRange(rem, unit),
      subText: !rem
        ? "No target"
        : remKm <= 0
        ? `Overdue (${Math.abs(remKm).toLocaleString()} ${unit})`
        : `In ${remKm.toLocaleString()} ${unit}`,
      subClass: !rem
        ? "text-muted-foreground"
        : remKm <= 0
        ? "text-destructive"
        : remKm <= 200
        ? "text-amber-600 dark:text-amber-400"
        : card.healthyClass,
    };
  });

  const mobileTargetGrid = [
    {
      key: "reserve",
      label: "Reserve",
      icon: AlertTriangle,
      iconClass: "text-amber-500",
      value: `${expectedReserveOdometer.toLocaleString()} ${unit}`,
      subText: isReserve || isEmpty ? "Reserve reached" : `In ${kmToReserve.toLocaleString()} ${unit}`,
      subClass: "text-amber-600 dark:text-amber-400",
    },
    {
      key: "empty",
      label: "Empty",
      icon: Navigation,
      iconClass: "text-destructive",
      value: `${expectedEmptyOdometer.toLocaleString()} ${unit}`,
      subText: isEmpty ? "Refill overdue" : `In ${kmRemaining.toLocaleString()} ${unit}`,
      subClass: "text-destructive",
    },
    ...serviceCards,
  ];

  return (
    <Card className="overflow-hidden">
      <CardHeader className="p-4 sm:p-5 border-b border-border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 sm:gap-3.5 space-y-0">
        <div className="min-w-0 space-y-2.5 sm:space-y-1.5">
          <div className="flex items-center justify-between sm:justify-start gap-2 flex-wrap">
            <CardTitle className="text-base font-semibold flex items-center gap-2 truncate">
              <Gauge className="h-4 w-4 text-teal-500 shrink-0" />
              Digital Meter
            </CardTitle>
            <Badge variant="outline" className={`text-[10px] font-medium shrink-0 ${statusConfig.badgeClass}`}>
              {statusLabel}
            </Badge>
          </div>

          {/* Desktop: 2-chip refill metadata row */}
          <div className="hidden sm:flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground min-w-0 max-w-full">
            <span className="inline-flex items-center gap-1 rounded-md bg-secondary/40 px-2 py-0.5 tabular-nums max-w-full">
              <Fuel className="h-3 w-3 text-teal-500 shrink-0" />
              <span className="truncate">Full tank {refillOdometer.toLocaleString()} {unit}</span>
            </span>
            {stationName && (
              <span className="inline-flex items-center gap-1 rounded-md bg-secondary/40 px-2 py-0.5 max-w-full">
                <MapPin className="h-3 w-3 text-sky-500 shrink-0" />
                <span className="truncate">{stationName}</span>
              </span>
            )}
          </div>

          {/* Mobile: Clean refill & station summary */}
          <div className="sm:hidden flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground min-w-0 w-full">
            <span className="tabular-nums">
              Full tank <span className="font-medium text-foreground/90">{refillOdometer.toLocaleString()} {unit}</span>
            </span>
            {stationName && (
              <span className="text-[11px] break-words">{stationName}</span>
            )}
          </div>
        </div>

        {(onUpdateOdometer || onOpenOdometerHistory || onOpenPreferences || onOpenNotifications) && (
          <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
            {onUpdateOdometer && (
              <Button
                variant="default"
                size="sm"
                onClick={() => onUpdateOdometer()}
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
                onClick={() => onOpenOdometerHistory()}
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
                className="gap-1.5 text-xs shrink-0 h-9 sm:h-8 px-2.5"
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
                className="gap-1.5 text-xs shrink-0 h-9 sm:h-8 px-3"
              >
                <Settings2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Settings</span>
              </Button>
            )}
          </div>
        )}
      </CardHeader>

      <CardContent className="px-4 py-5 sm:p-5 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Modern Semi-Circular Instrument Cluster Gauge */}
          <div
            ref={gaugeRef}
            className={`lg:col-span-5 h-full relative flex flex-col items-center justify-center rounded-2xl border border-border/70 bg-gradient-to-b bg-origin-border ${statusConfig.ambientClass} px-4 py-5 sm:p-5 transition-colors duration-500`}
          >
            <div className="relative w-full max-w-[260px]">
              <svg viewBox="0 0 220 132" className="w-full h-auto overflow-visible" aria-label={`Fuel gauge at ${fuelPercent}%`}>
                <defs>
                  <linearGradient id="fuelGaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#ef4444" />
                    <stop offset="25%" stopColor="#f59e0b" />
                    <stop offset="50%" stopColor="#0ea5e9" />
                    <stop offset="75%" stopColor="#14b8a6" />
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

                {/* Sleek Slender Instrument Needle */}
                <g
                  style={{
                    transform: `rotate(${needleRotationDeg}deg)`,
                    transformOrigin: `${cx}px ${cy}px`,
                  }}
                  className="transition-transform duration-[1500ms] ease-out"
                >
                  <path
                    d={`M ${cx} ${cy - 2} L ${cx - (radius - 10)} ${cy} L ${cx} ${cy + 2} Z`}
                    className="fill-foreground drop-shadow-[0_0_6px_rgba(255,255,255,0.45)]"
                  />
                </g>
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
                {vehicleName && (
                  <p className="text-[11px] font-semibold tracking-wide text-muted-foreground pt-1 truncate">
                    {vehicleName}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Digital LED Fuel Bar & Odometer Targets */}
          <div className="lg:col-span-7 space-y-4">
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

            {/* Mobile Only: Slim Current Odo Banner + 2x2 Targets Grid */}
            <div className="sm:hidden space-y-3">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/30 px-3.5 py-3">
                <span className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5 min-w-0 truncate">
                  <Gauge className="h-3.5 w-3.5 text-teal-500 shrink-0" />
                  <span className="truncate">Current Odometer</span>
                </span>
                <div className="text-right shrink-0">
                  <span className="text-sm font-bold text-foreground tabular-nums">
                    {liveOdometer.toLocaleString()} {unit}
                  </span>
                  <span className="text-[10px] font-medium text-teal-600 dark:text-teal-400 tabular-nums ml-1.5">
                    +{kmDriven.toLocaleString()} {unit}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {mobileTargetGrid.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.key} className="rounded-xl border border-border bg-secondary/30 p-3.5 min-w-0">
                      <p className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5">
                        <Icon className={`h-3.5 w-3.5 shrink-0 ${item.iconClass}`} />
                        <span className="truncate">{item.label}</span>
                      </p>
                      <p className="text-sm font-bold text-foreground tabular-nums mt-1 truncate">
                        {item.value}
                      </p>
                      <p className={`text-[11px] font-medium tabular-nums mt-0.5 truncate ${item.subClass}`}>
                        {item.subText}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Desktop: Target Odometer Cards (3-col) */}
            <div className="hidden sm:grid sm:grid-cols-3 gap-3">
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

            {/* Desktop: Next Oil Change & Next Service Reminders (2-col) */}
            <div className="hidden sm:grid sm:grid-cols-2 gap-3">
              {serviceCards.map((card) => {
                const Icon = card.icon;
                return (
                  <div key={card.key} className="rounded-xl border border-border bg-secondary/30 p-3.5">
                    <p className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5">
                      <Icon className={`h-3.5 w-3.5 ${card.iconClass}`} />
                      <span>{card.label}</span>
                    </p>
                    <p className="text-base font-bold text-foreground tabular-nums mt-1 truncate">
                      {card.value}
                    </p>
                    <p className={`text-[11px] font-medium tabular-nums mt-0.5 ${card.subClass}`}>
                      {card.subText}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Last Full Tank & Range Footer */}
        <div className="flex items-center justify-between gap-3 flex-wrap pt-4 sm:pt-3 border-t border-border/60">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-muted-foreground shrink-0">
              <Fuel className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-muted-foreground truncate">Last Full Tank</p>
              <p className="text-xs sm:text-sm font-semibold tabular-nums">
                {formatRefillAge(refillDate, nowMs)}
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
