"use client";

import { useEffect, useRef, useState } from "react";
import get from "lodash/get";
import { useVehicles, useDefaultVehicle, useUpdateVehicleOdometer } from "@/hooks/use-vehicles-query";
import { useFuelExpenses, useFuelGauge } from "@/hooks/use-fuel-query";
import { usePreferences } from "@/hooks/use-preferences-query";
import { DEFAULT_PREFERENCES } from "@/constants/preferences";
import { UpdateOdometerDialog } from "@/components/fuel/update-odometer-dialog";
import { Droplet, Gauge, Wrench } from "lucide-react";

const TIER_COLOR_MAP = {
  empty: { main: "#EF4444", ambient: "rgba(239, 68, 68, 0.10)" },
  no_refill: { main: "#EF4444", ambient: "rgba(239, 68, 68, 0.10)" },
  reserve: { main: "#F59E0B", ambient: "rgba(245, 158, 11, 0.10)" },
  moderate: { main: "#0EA5E9", ambient: "rgba(14, 165, 233, 0.09)" },
  good: { main: "#14B8A6", ambient: "rgba(20, 184, 166, 0.09)" },
  full: { main: "#10B981", ambient: "rgba(16, 185, 129, 0.09)" },
};

function formatNumber(n) {
  return Number(n || 0).toLocaleString("en-US");
}

function formatRefillAge(dateValue) {
  if (!dateValue) return null;
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return null;
  const days = Math.max(0, Math.floor((Date.now() - parsed.getTime()) / (1000 * 60 * 60 * 24)));
  if (days === 0) return "Today";
  if (days === 1) return "1d ago";
  return `${days}d ago`;
}

function formatReminderRange(rem, unit) {
  if (!rem) return "Not set";
  if (rem.minOdometer && rem.maxOdometer && rem.minOdometer !== rem.maxOdometer) {
    return `${formatNumber(rem.minOdometer)}–${formatNumber(rem.maxOdometer)} ${unit}`;
  }
  return `${formatNumber(rem.targetOdometer)} ${unit}`;
}

// 1:1 mirror of FuelGaugeBitmapRenderer.render(data) (580x340 Canvas)
function AndroidGaugeCanvas({ data, className = "w-full h-full object-contain" }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !data) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = 580;
    const height = 340;
    ctx.clearRect(0, 0, width, height);

    const cx = width / 2;
    const cy = 200;
    const radius = 152;
    const tierStyle = get(TIER_COLOR_MAP, data.fuelTier, TIER_COLOR_MAP.good);

    // 1. Subtle Outer Bezel Ring
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 22, Math.PI, Math.PI * 2, false);
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // 2. Radial Tick Marks
    for (let i = 0; i <= 8; i++) {
      const pct = i * 12.5;
      const isMajor = i % 2 === 0;
      const angleRad = ((180 + (pct / 100) * 180) * Math.PI) / 180;
      const innerR = radius + (isMajor ? 5 : 9);
      const outerR = radius + 19;
      ctx.beginPath();
      ctx.moveTo(cx + innerR * Math.cos(angleRad), cy + innerR * Math.sin(angleRad));
      ctx.lineTo(cx + outerR * Math.cos(angleRad), cy + outerR * Math.sin(angleRad));
      ctx.strokeStyle = isMajor ? "#94A3B8" : "#475569";
      ctx.lineWidth = isMajor ? 3.5 : 2;
      ctx.lineCap = "round";
      ctx.stroke();
    }

    // 3. Background Track Arc
    ctx.beginPath();
    ctx.arc(cx, cy, radius, Math.PI, Math.PI * 2, false);
    ctx.strokeStyle = "#262D3D";
    ctx.lineWidth = 20;
    ctx.lineCap = "round";
    ctx.stroke();

    // Reserve Zone Highlight on Left (E side, matching web Digital Meter)
    const reserveRatio = Math.max(0, Math.min(1, data.reserveDistance / Math.max(1, data.fullTankDistance)));
    const reserveSweep = reserveRatio * Math.PI;
    if (reserveSweep > 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, Math.PI, Math.PI + reserveSweep, false);
      ctx.strokeStyle = "rgba(245, 158, 11, 0.25)";
      ctx.lineWidth = 20;
      ctx.lineCap = "round";
      ctx.stroke();
    }

    // 4. Active Fuel Arc
    const fuelSweep = (data.fuelPercent / 100) * Math.PI;
    if (fuelSweep > 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, Math.PI, Math.PI + fuelSweep, false);
      if (data.status === "empty" || data.status === "no_refill") {
        ctx.strokeStyle = "#EF4444";
      } else if (data.status === "reserve") {
        ctx.strokeStyle = "#F59E0B";
      } else {
        const grad = ctx.createLinearGradient(cx - radius, cy, cx + radius, cy);
        grad.addColorStop(0, "#EF4444");
        grad.addColorStop(0.25, "#F59E0B");
        grad.addColorStop(0.5, "#0EA5E9");
        grad.addColorStop(0.75, "#14B8A6");
        grad.addColorStop(1, "#10B981");
        ctx.strokeStyle = grad;
      }
      ctx.lineWidth = 20;
      ctx.lineCap = "round";
      ctx.stroke();
    }

    // 5. Sleek Slender White Lance Needle & Metallic Center Hub
    const needleRad = ((180 + (data.fuelPercent / 100) * 180) * Math.PI) / 180;
    const tipR = radius - 20;
    const tipX = cx + tipR * Math.cos(needleRad);
    const tipY = cy + tipR * Math.sin(needleRad);
    const perpX = -Math.sin(needleRad);
    const perpY = Math.cos(needleRad);
    const halfBase = 4.2;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx + halfBase * perpX, cy + halfBase * perpY);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(cx - halfBase * perpX, cy - halfBase * perpY);
    ctx.closePath();
    ctx.fillStyle = "#F8FAFC";
    ctx.shadowColor = "rgba(255, 255, 255, 0.45)";
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fillStyle = "#262D3D";
    ctx.fill();
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fillStyle = "#F8FAFC";
    ctx.fill();

    // 6. E / 1/2 / F Labels
    ctx.textAlign = "center";
    ctx.font = "bold 22px sans-serif";
    ctx.fillStyle = "#EF4444";
    ctx.fillText("E", cx - radius - 8, cy + 34);

    ctx.font = "bold 19px sans-serif";
    ctx.fillStyle = "#94A3B8";
    ctx.fillText("1/2", cx, cy - radius - 28);

    ctx.font = "bold 22px sans-serif";
    ctx.fillStyle = "#14B8A6";
    ctx.fillText("F", cx + radius + 8, cy + 34);

    // 7. Center Digital Percentage, Remaining & Vehicle Name
    ctx.font = "bold 52px sans-serif";
    ctx.fillStyle = tierStyle.main;
    ctx.fillText(`${data.fuelPercent}%`, cx, cy + 56);

    ctx.font = "22px sans-serif";
    ctx.fillStyle = "#94A3B8";
    ctx.fillText(`${formatNumber(data.kmRemaining)} ${data.unit} remaining`, cx, cy + 88);

    if (data.vehicleName) {
      ctx.font = "bold 21px sans-serif";
      ctx.fillStyle = "#CBD5E1";
      ctx.fillText(data.vehicleName, cx, cy + 122);
    }
  }, [data]);

  return <canvas ref={canvasRef} width={580} height={340} className={className} />;
}

// 1:1 mirror of FuelGaugeBitmapRenderer.renderLedBar(data) (640x28 Canvas)
function AndroidLedBarCanvas({ data }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !data) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = 640;
    const height = 28;
    ctx.clearRect(0, 0, width, height);

    const segments = 10;
    const gap = 10;
    const segWidth = (width - gap * (segments - 1)) / segments;
    const radius = 7;

    const reserveRatio = Math.max(0, Math.min(1, data.reserveDistance / Math.max(1, data.fullTankDistance)));
    const reserveSegments = Math.max(2, Math.floor(reserveRatio * segments));

    for (let idx = 0; idx < segments; idx++) {
      const threshold = (idx + 1) * 10;
      const isLit = data.fuelPercent >= threshold - 5 && data.fuelPercent > 0;
      const isReserveSeg = idx + 1 <= reserveSegments;

      if (data.status === "empty" || data.status === "no_refill") {
        ctx.fillStyle = "rgba(239, 68, 68, 0.35)";
      } else if (isLit && isReserveSeg) {
        ctx.fillStyle = "#F59E0B";
      } else if (isLit) {
        ctx.fillStyle = "#14B8A6";
      } else {
        ctx.fillStyle = "#262D3D";
      }

      const left = idx * (segWidth + gap);
      ctx.beginPath();
      ctx.roundRect(left, 0, segWidth, height, radius);
      ctx.fill();
    }
  }, [data]);

  return <canvas ref={canvasRef} width={640} height={28} className="w-full h-[12px]" />;
}

function ActionChip({ label, primary = false, disabled = false, activeText = false, onClick }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="rounded-[10px] px-[12px] py-[7px] text-[11px] font-medium leading-none cursor-pointer transition-opacity hover:opacity-85 disabled:cursor-default"
      style={{
        backgroundColor: primary ? "#14B8A6" : "#1E2430",
        color: primary ? "#0B0D11" : activeText ? "#14B8A6" : "#94A3B8",
      }}
    >
      {label}
    </button>
  );
}

export default function WidgetPreviewPage() {
  const { defaultVehicleId } = useDefaultVehicle();
  const { data: fuelGauge, refetch: refetchGauge, isFetching } = useFuelGauge(defaultVehicleId);
  const { data: vehicles = [] } = useVehicles();
  const { data: fuelExpenses = [] } = useFuelExpenses(defaultVehicleId);
  const { data: preferences = DEFAULT_PREFERENCES } = usePreferences();
  const updateVehicleOdometer = useUpdateVehicleOdometer();

  const [isOdometerOpen, setIsOdometerOpen] = useState(false);

  const activeVehicle =
    vehicles.find((v) => (v.id || v._id) === defaultVehicleId) ||
    vehicles.find((v) => v.isDefault) ||
    vehicles[0] ||
    null;

  const data = {
    vehicleId: get(fuelGauge, "vehicleId", defaultVehicleId || ""),
    vehicleName: get(fuelGauge, "vehicleName", get(activeVehicle, "name", "My Vehicle")),
    unit: get(fuelGauge, "unit", get(activeVehicle, "mileageUnit", "km")),
    hasFullTankRefill: Boolean(get(fuelGauge, "hasFullTankRefill")),
    currentOdometer: get(fuelGauge, "currentOdometer", 0),
    refillOdometer: get(fuelGauge, "refillOdometer", 0),
    refillDate: get(fuelGauge, "refillDate", null),
    stationName: get(fuelGauge, "stationName", null),
    fullTankDistance: get(fuelGauge, "fullTankDistance", DEFAULT_PREFERENCES.fullTankDistance),
    reserveDistance: get(fuelGauge, "reserveDistance", DEFAULT_PREFERENCES.reserveDistance),
    kmDriven: get(fuelGauge, "kmDriven", 0),
    kmToReserve: get(fuelGauge, "kmToReserve", 0),
    kmRemaining: get(fuelGauge, "kmRemaining", 0),
    fuelPercent: get(fuelGauge, "fuelPercent", 0),
    expectedReserveOdometer: get(fuelGauge, "expectedReserveOdometer", 0),
    expectedEmptyOdometer: get(fuelGauge, "expectedEmptyOdometer", 0),
    status: get(fuelGauge, "status", "healthy"),
    fuelTier: get(fuelGauge, "fuelTier", "good"),
    statusLabel: get(fuelGauge, "statusLabel", "Good Range"),
  };

  const unit = data.unit;
  const accent = get(TIER_COLOR_MAP, `${data.fuelTier}.main`, TIER_COLOR_MAP.good.main);
  const syncedLabel = "Synced Just Now";
  const refillAge = formatRefillAge(data.refillDate);
  const rightMeta = [data.stationName, refillAge].filter(Boolean).join(" • ");

  const nextOilChange = get(fuelGauge, "upcomingReminders.nextOilChange", null);
  const nextService = get(fuelGauge, "upcomingReminders.nextService", null);

  return (
    <div className="mx-auto max-w-2xl space-y-6 pb-12">
      <div className="space-y-1">
        <h1 className="text-xl font-bold">Android Widget Preview (Digital Meter)</h1>
        <p className="text-xs text-muted-foreground">
          1:1 simulation of the Full-Height RideLedger • Digital Meter widget using live vehicle &amp; fuel data.
        </p>
      </div>

      {/* Simulated Android Phone Home Screen Frame */}
      <div className="mx-auto w-[360px] max-w-full rounded-[34px] border-4 border-zinc-800 bg-gradient-to-b from-slate-900 via-zinc-950 to-black p-4 shadow-2xl">
        <div className="mx-auto mb-4 h-1.5 w-16 rounded-full bg-zinc-700" />

        <div
          className="w-full min-h-[540px] rounded-[22px] p-[16px] flex flex-col gap-[12px]"
          style={{ backgroundColor: "#0B0D11" }}
        >
          {/* Header: Row 1 ([Icon] Digital Meter <-> Status Badge), Row 2 (Full tank <-> Station) */}
          <div className="space-y-[6px]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Gauge className="h-4 w-4 shrink-0" style={{ color: "#14B8A6" }} />
                <span className="text-[15px] font-bold truncate" style={{ color: "#F8FAFC" }}>
                  Digital Meter
                </span>
              </div>
              <span
                className="rounded-[8px] px-[8px] py-[4px] text-[10px] font-bold shrink-0"
                style={{ backgroundColor: "#1F2937", color: accent }}
              >
                {data.statusLabel}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px]" style={{ color: "#94A3B8" }}>
              <span className="tabular-nums truncate">
                Full tank {formatNumber(data.refillOdometer)} {unit}
              </span>
              {rightMeta && (
                <span className="truncate text-right">{rightMeta}</span>
              )}
            </div>
          </div>

          {/* Full-width Meter */}
          <div
            className="w-full h-[190px] rounded-[16px] overflow-hidden flex items-center justify-center"
            style={{
              backgroundColor: "#151922",
              backgroundImage: `linear-gradient(to bottom, ${get(TIER_COLOR_MAP, `${data.fuelTier}.ambient`, TIER_COLOR_MAP.good.ambient)}, rgba(21, 25, 34, 0) 65%)`,
            }}
          >
            <AndroidGaugeCanvas data={data} />
          </div>

          {/* Full-width 10-Segment LED Bar */}
          <div className="w-full rounded-[14px] p-[12px] space-y-[8px]" style={{ backgroundColor: "#151922" }}>
            <div className="flex items-center justify-between gap-2 text-[11px] font-medium tabular-nums">
              <span style={{ color: "#F8FAFC" }}>
                Driven {formatNumber(data.kmDriven)} / {formatNumber(data.fullTankDistance)} {unit}
              </span>
              <span style={{ color: accent }}>
                {data.kmRemaining <= 0
                  ? "Empty passed"
                  : data.status === "reserve"
                    ? `In reserve (${formatNumber(data.kmRemaining)} ${unit})`
                    : `${formatNumber(data.kmToReserve)} ${unit} to reserve`}
              </span>
            </div>

            <AndroidLedBarCanvas data={data} />

            <div className="flex items-center justify-between text-[10px]">
              <span className="font-bold" style={{ color: "#EF4444" }}>E</span>
              <span style={{ color: "#94A3B8" }}>RESERVE ({formatNumber(data.reserveDistance)} {unit})</span>
              <span className="font-bold" style={{ color: "#14B8A6" }}>F</span>
            </div>
          </div>

          {/* 3 Stat Tiles with km postfix */}
          <div className="grid grid-cols-3 gap-[6px]">
            <div className="rounded-[12px] p-[10px]" style={{ backgroundColor: "#151922" }}>
              <div className="text-[10px]" style={{ color: "#94A3B8" }}>Current Odo</div>
              <div className="text-[12px] font-bold tabular-nums" style={{ color: "#F8FAFC" }}>
                {formatNumber(data.currentOdometer)} {unit}
              </div>
              <div className="text-[10px] tabular-nums" style={{ color: "#14B8A6" }}>
                +{formatNumber(data.kmDriven)} {unit}
              </div>
            </div>
            <div className="rounded-[12px] p-[10px]" style={{ backgroundColor: "#151922" }}>
              <div className="text-[10px]" style={{ color: "#94A3B8" }}>Reserve At</div>
              <div className="text-[12px] font-bold tabular-nums" style={{ color: "#F8FAFC" }}>
                {formatNumber(data.expectedReserveOdometer)} {unit}
              </div>
              <div className="text-[10px] tabular-nums" style={{ color: "#F59E0B" }}>
                {data.kmToReserve <= 0 ? "Reached" : `In ${formatNumber(data.kmToReserve)} ${unit}`}
              </div>
            </div>
            <div className="rounded-[12px] p-[10px]" style={{ backgroundColor: "#151922" }}>
              <div className="text-[10px]" style={{ color: "#94A3B8" }}>Empty At</div>
              <div className="text-[12px] font-bold tabular-nums" style={{ color: "#F8FAFC" }}>
                {formatNumber(data.expectedEmptyOdometer)} {unit}
              </div>
              <div className="text-[10px] tabular-nums" style={{ color: "#EF4444" }}>
                {data.kmRemaining <= 0 ? "Overdue" : `In ${formatNumber(data.kmRemaining)} ${unit}`}
              </div>
            </div>
          </div>

          {/* 2 Main Upcoming Reminders: Next Oil Change & Next Service */}
          <div className="grid grid-cols-2 gap-[6px]">
            <div className="rounded-[12px] p-[10px]" style={{ backgroundColor: "#151922" }}>
              <div className="flex items-center gap-1.5 text-[10px]" style={{ color: "#94A3B8" }}>
                <Droplet className="h-3 w-3 shrink-0" style={{ color: "#14B8A6" }} />
                <span>Next Oil Change</span>
              </div>
              <div className="text-[11px] font-bold tabular-nums mt-0.5 truncate" style={{ color: "#F8FAFC" }}>
                {formatReminderRange(nextOilChange, unit)}
              </div>
              <div
                className="text-[10px] tabular-nums"
                style={{
                  color: !nextOilChange
                    ? "#64748B"
                    : nextOilChange.kmRemaining <= 0
                      ? "#EF4444"
                      : nextOilChange.kmRemaining <= 200
                        ? "#F59E0B"
                        : "#14B8A6",
                }}
              >
                {!nextOilChange
                  ? "No target"
                  : nextOilChange.kmRemaining <= 0
                    ? `Overdue (${formatNumber(Math.abs(nextOilChange.kmRemaining))} ${unit})`
                    : `In ${formatNumber(nextOilChange.kmRemaining)} ${unit}`}
              </div>
            </div>

            <div className="rounded-[12px] p-[10px]" style={{ backgroundColor: "#151922" }}>
              <div className="flex items-center gap-1.5 text-[10px]" style={{ color: "#94A3B8" }}>
                <Wrench className="h-3 w-3 shrink-0" style={{ color: "#0EA5E9" }} />
                <span>Next Service</span>
              </div>
              <div className="text-[11px] font-bold tabular-nums mt-0.5 truncate" style={{ color: "#F8FAFC" }}>
                {formatReminderRange(nextService, unit)}
              </div>
              <div
                className="text-[10px] tabular-nums"
                style={{
                  color: !nextService
                    ? "#64748B"
                    : nextService.kmRemaining <= 0
                      ? "#EF4444"
                      : nextService.kmRemaining <= 200
                        ? "#F59E0B"
                        : "#0EA5E9",
                }}
              >
                {!nextService
                  ? "No target"
                  : nextService.kmRemaining <= 0
                    ? `Overdue (${formatNumber(Math.abs(nextService.kmRemaining))} ${unit})`
                    : `In ${formatNumber(nextService.kmRemaining)} ${unit}`}
              </div>
            </div>
          </div>

          <div className="flex-1" />

          {/* Bottom Bar: Synced time (left) & Refresh + Update (right) */}
          <div className="flex items-center gap-[6px]">
            <div className="flex-1 text-[11px]" style={{ color: "#94A3B8" }}>
              {syncedLabel}
            </div>
            <ActionChip
              label={isFetching ? "⟳ Syncing..." : "↻ Refresh"}
              disabled={isFetching}
              activeText={isFetching}
              onClick={() => refetchGauge()}
            />
            <ActionChip label="Update" primary onClick={() => setIsOdometerOpen(true)} />
          </div>
        </div>
      </div>

      <UpdateOdometerDialog
        open={isOdometerOpen}
        onOpenChange={setIsOdometerOpen}
        vehicles={vehicles}
        initialVehicle={activeVehicle}
        fuelExpenses={fuelExpenses}
        preferences={preferences}
        onSave={async ({ id, currentOdometer }) => {
          await updateVehicleOdometer.mutateAsync({ id, currentOdometer });
        }}
        isLoading={updateVehicleOdometer.isPending}
      />
    </div>
  );
}
