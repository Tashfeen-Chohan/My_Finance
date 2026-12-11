"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Gauge, Check, Plus } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { DEFAULT_PREFERENCES } from "@/constants/preferences";

export function UpdateOdometerDialog({
  open,
  onOpenChange,
  gauge = null,
  vehicles = [],
  initialVehicle = null,
  fuelExpenses = [],
  maintenanceLogs = [],
  preferences = DEFAULT_PREFERENCES,
  onSave,
  isLoading = false,
}) {
  const { toast } = useToast();

  const resolveDefaultVehicle = () => {
    if (gauge?.vehicleId) {
      return {
        id: gauge.vehicleId,
        name: gauge.vehicleName,
        mileageUnit: gauge.unit,
        currentOdometer: gauge.currentOdometer,
      };
    }
    return initialVehicle || vehicles.find((v) => v.isDefault) || vehicles[0] || null;
  };

  const [selectedVehicleId, setSelectedVehicleId] = useState(
    () => resolveDefaultVehicle()?.id || resolveDefaultVehicle()?._id || ""
  );
  const [odometerInput, setOdometerInput] = useState(
    () => String(resolveDefaultVehicle()?.currentOdometer ?? 0)
  );

  const [prevSync, setPrevSync] = useState({ open, initialVehicle, gauge });
  if (prevSync.open !== open || prevSync.initialVehicle !== initialVehicle || prevSync.gauge !== gauge) {
    setPrevSync({ open, initialVehicle, gauge });
    const target = resolveDefaultVehicle();
    setSelectedVehicleId(target?.id || target?._id || "");
    setOdometerInput(String(target?.currentOdometer ?? 0));
  }

  const selectedVehicle = gauge?.vehicleId
    ? resolveDefaultVehicle()
    : vehicles.find((v) => (v.id || v._id) === selectedVehicleId) || resolveDefaultVehicle();
  const selectedId = selectedVehicle?.id || selectedVehicle?._id;
  const unit = selectedVehicle?.mileageUnit || "km";
  const currentSavedOdometer = Number(selectedVehicle?.currentOdometer ?? 0);
  const parsedOdometer = Number(odometerInput);
  const isValidNumber = odometerInput !== "" && !Number.isNaN(parsedOdometer) && parsedOdometer >= 0;
  const deltaKm = isValidNumber ? parsedOdometer - currentSavedOdometer : 0;

  let minOdometer;
  let maxOdometer;
  let fullTankDistance;
  let referenceRefillOdometer = null;

  if (gauge) {
    minOdometer = gauge.minOdometer;
    maxOdometer = gauge.maxOdometer;
    fullTankDistance = gauge.fullTankDistance;
    referenceRefillOdometer = gauge.hasFullTankRefill ? gauge.refillOdometer : null;
  } else {
    const vehicleFuels = fuelExpenses.filter((f) => !f.vehicleId || f.vehicleId === selectedId);
    const vehicleMaintenances = maintenanceLogs.filter((m) => !m.vehicleId || m.vehicleId === selectedId);
    const maxFuelOdometer = vehicleFuels.reduce((max, item) => Math.max(max, Number(item.odometer || 0)), 0);
    const maxMaintenanceOdometer = vehicleMaintenances.reduce(
      (max, item) => Math.max(max, Number(item.odometer || 0)),
      0
    );
    minOdometer = Math.max(
      Number(selectedVehicle?.initialOdometer || 0),
      maxFuelOdometer,
      maxMaintenanceOdometer
    );

    fullTankDistance = Number(preferences?.fullTankDistance) || DEFAULT_PREFERENCES.fullTankDistance;
    const matchingRefill = vehicleFuels.find((item) => !item.isLocked && item.isFullTank) || null;
    referenceRefillOdometer = matchingRefill ? Number(matchingRefill.odometer || 0) : null;
    const maxReferenceOdometer = referenceRefillOdometer ?? minOdometer;
    maxOdometer = maxReferenceOdometer + 2 * fullTankDistance;
  }

  const isBelowMin = isValidNumber && parsedOdometer < minOdometer;
  const isAboveMax = isValidNumber && parsedOdometer > maxOdometer;
  const isOutOfBounds = !isValidNumber || isBelowMin || isAboveMax;

  const previewPercent =
    referenceRefillOdometer !== null && isValidNumber
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(
              ((fullTankDistance - Math.max(0, parsedOdometer - referenceRefillOdometer)) /
                fullTankDistance) *
                100
            )
          )
        )
      : null;

  const handleVehicleChange = (newId) => {
    setSelectedVehicleId(newId);
    const v = vehicles.find((item) => (item.id || item._id) === newId);
    setOdometerInput(String(v?.currentOdometer ?? 0));
  };

  const handleQuickAdd = (amount) => {
    const base = isValidNumber ? parsedOdometer : currentSavedOdometer;
    setOdometerInput(String(Math.min(maxOdometer, Math.max(minOdometer, base + amount))));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedVehicle) {
      toast({
        title: "No Vehicle Selected",
        description: "Please add a vehicle first before updating odometer",
        variant: "destructive",
      });
      return;
    }

    if (!isValidNumber || isBelowMin || isAboveMax) {
      toast({
        title: "Invalid Odometer",
        description: isBelowMin
          ? `Odometer cannot be less than ${minOdometer.toLocaleString()} ${unit}`
          : isAboveMax
            ? `Odometer cannot exceed ${maxOdometer.toLocaleString()} ${unit}`
            : "Odometer reading must be a non-negative number",
        variant: "destructive",
      });
      return;
    }

    try {
      const id = selectedVehicle.id || selectedVehicle._id;
      await onSave({ id, currentOdometer: parsedOdometer });
      toast({
        title: "Odometer Updated",
        description: `${selectedVehicle.name} set to ${parsedOdometer.toLocaleString()} ${unit}`,
        variant: "success",
      });
      onOpenChange(false);
    } catch (err) {
      toast({
        title: "Update Failed",
        description: err instanceof Error ? err.message : "Could not update odometer",
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="max-w-md w-[92vw] sm:w-full p-4 sm:p-6 rounded-2xl"
      >
        <DialogHeader className="space-y-2 pb-3 border-b border-border/40 text-left">
          <DialogTitle className="flex items-center gap-2 text-base font-semibold">
            <Gauge className="h-4 w-4 text-teal-500" />
            Update Current Odometer
          </DialogTitle>
          <DialogDescription className="text-xs">
            Keep your vehicle odometer current to see real-time fuel level and reserve distance.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {vehicles.length > 1 && (
            <div className="space-y-1.5">
              <Label htmlFor="odometer-vehicle" className="text-xs font-medium">
                Vehicle
              </Label>
              <Select value={selectedVehicleId} onValueChange={handleVehicleChange}>
                <SelectTrigger id="odometer-vehicle" className="h-9 text-sm">
                  <SelectValue placeholder="Select vehicle" />
                </SelectTrigger>
                <SelectContent>
                  {vehicles.map((v) => {
                    const id = v.id || v._id;
                    return (
                      <SelectItem key={id} value={id}>
                        {v.name} ({Number(v.currentOdometer || 0).toLocaleString()} {v.mileageUnit || "km"})
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="current-odometer-input" className="text-xs font-medium">
                Current Odometer ({unit})
              </Label>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                Saved: {currentSavedOdometer.toLocaleString()} {unit}
              </span>
            </div>

            <Input
              id="current-odometer-input"
              type="number"
              inputMode="numeric"
              min={minOdometer}
              max={maxOdometer}
              step="1"
              value={odometerInput}
              onChange={(e) => setOdometerInput(e.target.value)}
              placeholder={`Enter ${unit} reading`}
              className="text-base font-semibold tabular-nums h-10"
            />

            <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
              <span>Min: {minOdometer.toLocaleString()} {unit}</span>
              <span>Max: {maxOdometer.toLocaleString()} {unit}</span>
            </div>

            {isBelowMin && (
              <p className="text-[11px] text-destructive font-medium">
                Cannot be less than last refill / maintenance odometer ({minOdometer.toLocaleString()} {unit}).
              </p>
            )}
            {isAboveMax && (
              <p className="text-[11px] text-destructive font-medium">
                Cannot exceed 2× tank capacity above reference ({maxOdometer.toLocaleString()} {unit}).
              </p>
            )}

            {/* Quick-add buttons for one-tap updates */}
            <div className="grid grid-cols-4 gap-1.5 pt-1">
              {[25, 50, 75, 100].map((inc) => (
                <Button
                  key={inc}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleQuickAdd(inc)}
                  disabled={(isValidNumber ? parsedOdometer : currentSavedOdometer) >= maxOdometer}
                  className="h-8 px-1.5 text-xs gap-0.5 tabular-nums w-full"
                >
                  <Plus className="h-3 w-3 shrink-0" />
                  <span className="truncate">{inc} {unit}</span>
                </Button>
              ))}
            </div>
          </div>

          {/* Live Preview */}
          {isValidNumber && (
            <div className="rounded-xl border border-border bg-secondary/30 p-3 flex items-center justify-between text-xs">
              <div>
                <span className="text-muted-foreground">Change: </span>
                <span className={`font-semibold tabular-nums ${deltaKm >= 0 ? "text-teal-500" : "text-amber-500"}`}>
                  {deltaKm >= 0 ? `+${deltaKm.toLocaleString()}` : deltaKm.toLocaleString()} {unit}
                </span>
              </div>
              {previewPercent !== null && (
                <div>
                  <span className="text-muted-foreground">Gauge Preview: </span>
                  <span className="font-bold text-foreground tabular-nums">{previewPercent}%</span>
                </div>
              )}
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading || isOutOfBounds} className="gap-1.5">
              <Check className="h-4 w-4" />
              {isLoading ? "Saving..." : "Save Odometer"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
