"use client";

import React, { useEffect, useRef, useState } from "react";
import { useVehicles, useUpdateVehicleOdometer } from "@/hooks/use-vehicles-query";
import { useFuelExpenses } from "@/hooks/use-fuel-query";
import { usePreferences } from "@/hooks/use-preferences-query";
import { DEFAULT_PREFERENCES } from "@/constants/preferences";
import { UpdateOdometerDialog } from "@/components/fuel/update-odometer-dialog";
import { Button } from "@/components/ui/button";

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

// 1:1 mirror of FuelGaugeBitmapRenderer.kt (480x310 Canvas)
function AndroidGaugeCanvas({ data, className = "w-full h-full object-contain" }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !data) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = 480;
    const height = 310;
    ctx.clearRect(0, 0, width, height);

    const cx = width / 2;
    const cy = 205;
    const radius = 152;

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

    // 4. Reserve Zone Highlight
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

    // 5. Active Fuel Arc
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
        grad.addColorStop(0.55, "#14B8A6");
        grad.addColorStop(1, "#10B981");
        ctx.strokeStyle = grad;
      }
      ctx.lineWidth = 20;
      ctx.lineCap = "round";
      ctx.stroke();
    }

    // 6. Tapered Needle & Metallic Center Hub
    const needleRad = ((180 + (data.fuelPercent / 100) * 180) * Math.PI) / 180;
    const tipX = cx + (radius - 26) * Math.cos(needleRad);
    const tipY = cy + (radius - 26) * Math.sin(needleRad);

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(tipX, tipY);
    ctx.strokeStyle = "#F8FAFC";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.stroke();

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

    // 7. E / 1/2 / F Labels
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

    // 8. Center Digital Percentage & Remaining
    const statusColor =
      data.status === "empty" || data.status === "no_refill"
        ? "#EF4444"
        : data.status === "reserve"
          ? "#F59E0B"
          : "#14B8A6";

    ctx.font = "bold 52px sans-serif";
    ctx.fillStyle = statusColor;
    ctx.fillText(`${data.fuelPercent}%`, cx, cy + 56);

    ctx.font = "22px sans-serif";
    ctx.fillStyle = "#94A3B8";
    ctx.fillText(`${formatNumber(data.kmRemaining)} ${data.unit} remaining`, cx, cy + 88);
  }, [data]);

  return <canvas ref={canvasRef} width={480} height={310} className={className} />;
}

function SegmentedLedBar({ data }) {
  const reserveRatio = Math.max(0, Math.min(1, data.reserveDistance / Math.max(1, data.fullTankDistance)));
  const reserveSegments = Math.max(2, Math.floor(reserveRatio * 10));

  return (
    <div className="grid grid-cols-10 gap-1 w-full">
      {Array.from({ length: 10 }, (_, idx) => {
        const threshold = (idx + 1) * 10;
        const isLit = data.fuelPercent >= threshold - 5 && data.fuelPercent > 0;
        const isReserveSeg = idx + 1 <= reserveSegments;
        let bg = "#262D3D";
        if (data.status === "empty") bg = "rgba(239, 68, 68, 0.35)";
        else if (isLit && isReserveSeg) bg = "#F59E0B";
        else if (isLit) bg = "#14B8A6";

        return <div key={idx} className="h-[10px] rounded-[3px]" style={{ backgroundColor: bg }} />;
      })}
    </div>
  );
}

function ActionChip({ label, primary = false, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-[10px] px-[10px] py-[6px] text-[11px] font-medium leading-none cursor-pointer transition-opacity hover:opacity-85"
      style={{
        backgroundColor: primary ? "#14B8A6" : "#1E2430",
        color: primary ? "#0B0D11" : "#94A3B8",
      }}
    >
      {label}
    </button>
  );
}

export default function WidgetPreviewPage() {
  const { data: vehicles = [], refetch: refetchVehicles } = useVehicles();
  const { data: fuelExpenses = [] } = useFuelExpenses(null);
  const { data: preferences = DEFAULT_PREFERENCES } = usePreferences();
  const updateVehicleOdometer = useUpdateVehicleOdometer();

  const [selectedTab, setSelectedTab] = useState(() => {
    if (typeof window !== "undefined") {
      return window.localStorage.getItem("widget_preview_tab") || "fullscreen";
    }
    return "fullscreen";
  });
  const [isOdometerOpen, setIsOdometerOpen] = useState(false);

  const handleSelectTab = (tabId) => {
    setSelectedTab(tabId);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("widget_preview_tab", tabId);
    }
  };

  const latestRefill = fuelExpenses.find((item) => !item.isLocked && item.isFullTank);
  const activeVehicle =
    vehicles.find((v) => (v.id || v._id) === latestRefill?.vehicleId) ||
    vehicles.find((v) => v.isDefault) ||
    vehicles[0] ||
    null;

  const unit = activeVehicle?.mileageUnit || "km";
  const fullTankDistance = Number(preferences?.fullTankDistance) || DEFAULT_PREFERENCES.fullTankDistance;
  const reserveDistance = Number(preferences?.reserveDistance) || DEFAULT_PREFERENCES.reserveDistance;
  const refillOdometer = Number(latestRefill?.odometer ?? activeVehicle?.currentOdometer ?? 0);
  const liveOdometer = Math.max(refillOdometer, Number(activeVehicle?.currentOdometer ?? refillOdometer));
  const reserveTrigger = Math.max(1, fullTankDistance - reserveDistance);
  const expectedReserveOdometer = refillOdometer + reserveTrigger;
  const expectedEmptyOdometer = refillOdometer + fullTankDistance;

  const kmDriven = Math.max(0, liveOdometer - refillOdometer);
  const kmRemaining = latestRefill ? Math.max(0, fullTankDistance - kmDriven) : 0;
  const kmToReserve = Math.max(0, expectedReserveOdometer - liveOdometer);
  const fuelPercent = latestRefill
    ? Math.max(0, Math.min(100, Math.round((kmRemaining / fullTankDistance) * 100)))
    : 0;

  const status = !latestRefill
    ? "no_refill"
    : kmRemaining <= 0
      ? "empty"
      : kmRemaining <= reserveDistance
        ? "reserve"
        : "healthy";

  const statusLabel =
    status === "no_refill"
      ? "No Full Tank Refill"
      : status === "empty"
        ? "Empty / Refill Now"
        : status === "reserve"
          ? "Reserve Zone"
          : "Healthy Range";

  const accent =
    status === "empty" || status === "no_refill"
      ? "#EF4444"
      : status === "reserve"
        ? "#F59E0B"
        : "#14B8A6";

  const data = {
    vehicleId: activeVehicle?.id || activeVehicle?._id || "",
    vehicleName: activeVehicle?.name || "My Vehicle",
    unit,
    hasFullTankRefill: Boolean(latestRefill),
    currentOdometer: liveOdometer,
    refillOdometer,
    refillDate: latestRefill?.date || null,
    stationName: latestRefill?.stationName || null,
    fullTankDistance,
    reserveDistance,
    kmDriven,
    kmToReserve,
    kmRemaining,
    fuelPercent,
    expectedReserveOdometer,
    expectedEmptyOdometer,
    status,
    statusLabel,
  };

  const syncedLabel = "Synced Just Now";
  const refillMetaParts = [`Refill ${formatNumber(data.refillOdometer)} ${unit}`];
  if (data.stationName) refillMetaParts.push(data.stationName);
  const age = formatRefillAge(data.refillDate);
  if (age) refillMetaParts.push(age);
  const refillHeaderMeta = refillMetaParts.join(" • ");

  const handleQuickAdd = async (delta) => {
    if (!data.vehicleId) return;
    await updateVehicleOdometer.mutateAsync({
      id: data.vehicleId,
      currentOdometer: liveOdometer + delta,
    });
  };

  const tabs = [
    { id: "fullscreen", label: "Full Screen (4×5)" },
    { id: "detailed", label: "Detailed (4×3)" },
    { id: "compact", label: "Compact (4×2)" },
    { id: "minimal", label: "Minimal (2×1)" },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-6 pb-12">
      <div className="space-y-1">
        <h1 className="text-xl font-bold">Android Widget Preview (Temporary)</h1>
        <p className="text-xs text-muted-foreground">
          Pixel-matched simulation of your 4 Jetpack Glance widgets using live vehicle &amp; fuel data.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <Button
            key={tab.id}
            size="sm"
            variant={selectedTab === tab.id ? "default" : "outline"}
            onClick={() => handleSelectTab(tab.id)}
            className="text-xs"
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {/* Simulated Android Phone Home Screen Frame */}
      <div className="mx-auto w-[360px] rounded-[34px] border-4 border-zinc-800 bg-gradient-to-b from-slate-900 via-zinc-950 to-black p-4 shadow-2xl">
        <div className="mx-auto mb-4 h-1.5 w-16 rounded-full bg-zinc-700" />

        {/* 1. MINIMAL (2x1) */}
        {selectedTab === "minimal" && (
          <div
            className="w-[180px] h-[76px] rounded-[18px] px-[14px] py-[10px] flex items-center"
            style={{ backgroundColor: "#0B0D11" }}
          >
            <div className="flex-1 min-w-0">
              <div className="text-[24px] font-bold leading-tight tabular-nums" style={{ color: accent }}>
                {data.fuelPercent}%
              </div>
              <div className="text-[11px]" style={{ color: "#94A3B8" }}>
                {formatNumber(data.kmRemaining)} {unit} left
              </div>
            </div>
            <ActionChip label="↻" onClick={() => refetchVehicles()} />
            <div className="w-[6px]" />
            <ActionChip label="Odo" primary onClick={() => setIsOdometerOpen(true)} />
          </div>
        )}

        {/* 2. COMPACT (4x2) */}
        {selectedTab === "compact" && (
          <div className="w-full rounded-[20px] p-[12px] space-y-[6px]" style={{ backgroundColor: "#0B0D11" }}>
            <div className="flex items-center">
              <div className="flex-1 min-w-0">
                <div className="text-[14px] font-bold truncate" style={{ color: "#F8FAFC" }}>
                  {data.vehicleName}
                </div>
                <div className="text-[10px]" style={{ color: accent }}>
                  {data.statusLabel} • {syncedLabel}
                </div>
              </div>
              <ActionChip label="↻" onClick={() => refetchVehicles()} />
              <div className="w-[6px]" />
              <ActionChip label="Update" primary onClick={() => setIsOdometerOpen(true)} />
            </div>

            <div className="flex items-center gap-[10px]">
              <div
                className="w-[126px] h-[82px] rounded-[12px] p-[4px] flex items-center justify-center shrink-0"
                style={{ backgroundColor: "#151922" }}
              >
                <AndroidGaugeCanvas data={data} />
              </div>
              <div className="flex-1 min-w-0">
                <SegmentedLedBar data={data} />
                <div className="mt-[8px] text-[12px] font-bold tabular-nums" style={{ color: "#F8FAFC" }}>
                  Odo: {formatNumber(data.currentOdometer)} {unit}
                </div>
                <div className="text-[10px] tabular-nums" style={{ color: "#94A3B8" }}>
                  Driven {formatNumber(data.kmDriven)} / {formatNumber(data.fullTankDistance)} {unit}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3. DETAILED (4x3) */}
        {selectedTab === "detailed" && (
          <div className="w-full rounded-[22px] p-[14px] space-y-[8px]" style={{ backgroundColor: "#0B0D11" }}>
            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <div className="text-[14px] font-bold truncate" style={{ color: "#F8FAFC" }}>
                  {data.vehicleName} • Live Gauge
                </div>
                <div className="text-[10px] truncate" style={{ color: "#94A3B8" }}>
                  Refill: {formatNumber(data.refillOdometer)} {unit} • {syncedLabel}
                </div>
              </div>
              <span
                className="rounded-[8px] px-[8px] py-[4px] text-[10px] font-bold shrink-0"
                style={{ backgroundColor: "#1F2937", color: accent }}
              >
                {data.statusLabel}
              </span>
            </div>

            <div className="flex items-center gap-[10px]">
              <div
                className="w-[140px] h-[92px] rounded-[14px] p-[4px] flex items-center justify-center shrink-0"
                style={{ backgroundColor: "#151922" }}
              >
                <AndroidGaugeCanvas data={data} />
              </div>
              <div className="flex-1 min-w-0 space-y-[6px]">
                <div className="text-[11px] font-medium tabular-nums" style={{ color: "#F8FAFC" }}>
                  Driven {formatNumber(data.kmDriven)} / {formatNumber(data.fullTankDistance)} {unit}
                </div>
                <SegmentedLedBar data={data} />
                <div className="text-[10px] font-medium tabular-nums" style={{ color: accent }}>
                  {data.kmRemaining <= 0
                    ? "Empty target passed"
                    : data.status === "reserve"
                      ? `In reserve (${formatNumber(data.kmRemaining)} ${unit} left)`
                      : `${formatNumber(data.kmToReserve)} ${unit} to reserve`}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-[6px]">
              <div className="rounded-[10px] p-[8px]" style={{ backgroundColor: "#151922" }}>
                <div className="text-[10px]" style={{ color: "#94A3B8" }}>Current Odo</div>
                <div className="text-[12px] font-bold tabular-nums" style={{ color: "#F8FAFC" }}>
                  {formatNumber(data.currentOdometer)}
                </div>
                <div className="text-[10px] tabular-nums" style={{ color: "#14B8A6" }}>
                  +{formatNumber(data.kmDriven)} {unit}
                </div>
              </div>
              <div className="rounded-[10px] p-[8px]" style={{ backgroundColor: "#151922" }}>
                <div className="text-[10px]" style={{ color: "#94A3B8" }}>Reserve At</div>
                <div className="text-[12px] font-bold tabular-nums" style={{ color: "#F8FAFC" }}>
                  {formatNumber(data.expectedReserveOdometer)}
                </div>
                <div className="text-[10px] tabular-nums" style={{ color: "#F59E0B" }}>
                  {data.kmToReserve <= 0 ? "Reached" : `In ${formatNumber(data.kmToReserve)}`}
                </div>
              </div>
              <div className="rounded-[10px] p-[8px]" style={{ backgroundColor: "#151922" }}>
                <div className="text-[10px]" style={{ color: "#94A3B8" }}>Empty At</div>
                <div className="text-[12px] font-bold tabular-nums" style={{ color: "#F8FAFC" }}>
                  {formatNumber(data.expectedEmptyOdometer)}
                </div>
                <div className="text-[10px] tabular-nums" style={{ color: "#EF4444" }}>
                  {data.kmRemaining <= 0 ? "Overdue" : `In ${formatNumber(data.kmRemaining)}`}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-[6px] pt-[2px]">
              <ActionChip label="↻ Refresh" onClick={() => refetchVehicles()} />
              <ActionChip label="+25" onClick={() => handleQuickAdd(25)} />
              <ActionChip label="+50" onClick={() => handleQuickAdd(50)} />
              <div className="flex-1" />
              <ActionChip label="Update Odo" primary onClick={() => setIsOdometerOpen(true)} />
            </div>
          </div>
        )}

        {/* 4. FULL SCREEN (4x5) */}
        {selectedTab === "fullscreen" && (
          <div
            className="w-full min-h-[540px] rounded-[22px] p-[16px] flex flex-col gap-[12px]"
            style={{ backgroundColor: "#0B0D11" }}
          >
            {/* Header */}
            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <div className="text-[15px] font-bold truncate" style={{ color: "#F8FAFC" }}>
                  {data.vehicleName} • Live Gauge
                </div>
                <div className="text-[11px] truncate" style={{ color: "#94A3B8" }}>
                  {refillHeaderMeta}
                </div>
              </div>
              <span
                className="rounded-[8px] px-[8px] py-[4px] text-[10px] font-bold shrink-0"
                style={{ backgroundColor: "#1F2937", color: accent }}
              >
                {data.statusLabel}
              </span>
            </div>

            {/* Full-width Meter */}
            <div
              className="w-full h-[190px] rounded-[16px] p-[8px] flex items-center justify-center"
              style={{ backgroundColor: "#151922" }}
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

              <SegmentedLedBar data={data} />

              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold" style={{ color: "#EF4444" }}>E</span>
                <span style={{ color: "#94A3B8" }}>RESERVE ({formatNumber(data.reserveDistance)} {unit})</span>
                <span className="font-bold" style={{ color: "#14B8A6" }}>F</span>
              </div>
            </div>

            {/* 3 Stat Tiles with km postfix */}
            <div className="grid grid-cols-3 gap-[6px]">
              <div className="rounded-[10px] p-[8px]" style={{ backgroundColor: "#151922" }}>
                <div className="text-[10px]" style={{ color: "#94A3B8" }}>Current Odo</div>
                <div className="text-[12px] font-bold tabular-nums" style={{ color: "#F8FAFC" }}>
                  {formatNumber(data.currentOdometer)} {unit}
                </div>
                <div className="text-[10px] tabular-nums" style={{ color: "#14B8A6" }}>
                  +{formatNumber(data.kmDriven)} {unit}
                </div>
              </div>
              <div className="rounded-[10px] p-[8px]" style={{ backgroundColor: "#151922" }}>
                <div className="text-[10px]" style={{ color: "#94A3B8" }}>Reserve At</div>
                <div className="text-[12px] font-bold tabular-nums" style={{ color: "#F8FAFC" }}>
                  {formatNumber(data.expectedReserveOdometer)} {unit}
                </div>
                <div className="text-[10px] tabular-nums" style={{ color: "#F59E0B" }}>
                  {data.kmToReserve <= 0 ? "Reached" : `In ${formatNumber(data.kmToReserve)} ${unit}`}
                </div>
              </div>
              <div className="rounded-[10px] p-[8px]" style={{ backgroundColor: "#151922" }}>
                <div className="text-[10px]" style={{ color: "#94A3B8" }}>Empty At</div>
                <div className="text-[12px] font-bold tabular-nums" style={{ color: "#F8FAFC" }}>
                  {formatNumber(data.expectedEmptyOdometer)} {unit}
                </div>
                <div className="text-[10px] tabular-nums" style={{ color: "#EF4444" }}>
                  {data.kmRemaining <= 0 ? "Overdue" : `In ${formatNumber(data.kmRemaining)} ${unit}`}
                </div>
              </div>
            </div>

            <div className="flex-1" />

            {/* Bottom Bar: Synced time (left) & Refresh + Update (right) */}
            <div className="flex items-center gap-[6px]">
              <div className="flex-1 text-[11px]" style={{ color: "#94A3B8" }}>
                {syncedLabel}
              </div>
              <ActionChip label="↻ Refresh" onClick={() => refetchVehicles()} />
              <ActionChip label="Update" primary onClick={() => setIsOdometerOpen(true)} />
            </div>
          </div>
        )}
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
