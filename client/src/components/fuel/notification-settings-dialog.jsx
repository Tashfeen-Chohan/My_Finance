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
import { Badge } from "@/components/ui/badge";
import { Bell, BellOff, Check, Plus, Send, Trash2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import {
  useNotificationSettings,
  useSubscribePush,
  useUnsubscribePush,
  useUpdateNotificationSchedule,
  useSendTestNotification,
} from "@/hooks/use-notifications-query";

const DEFAULT_TIMES = ["09:00", "20:00"];

export function NotificationSettingsDialog({ open, onOpenChange }) {
  const { toast } = useToast();
  const { data: settings, isLoading } = useNotificationSettings();
  const subscribeMutation = useSubscribePush();
  const unsubscribeMutation = useUnsubscribePush();
  const updateScheduleMutation = useUpdateNotificationSchedule();
  const sendTestMutation = useSendTestNotification();

  const [times, setTimes] = useState(DEFAULT_TIMES);
  const [newTime, setNewTime] = useState("14:00");
  const [prevSync, setPrevSync] = useState({ open, settings });

  if (prevSync.open !== open || prevSync.settings !== settings) {
    setPrevSync({ open, settings });
    if (settings?.reminderTimes?.length) {
      setTimes(settings.reminderTimes);
    } else {
      setTimes(DEFAULT_TIMES);
    }
  }

  const isSubscribed = Boolean(settings?.subscribed && settings?.enabled);
  const isBusy =
    subscribeMutation.isPending ||
    unsubscribeMutation.isPending ||
    updateScheduleMutation.isPending;

  const runAction = async (action, successTitle, successDesc, errorTitle, fallbackError) => {
    try {
      const result = await action();
      if (successTitle) {
        toast({ title: successTitle, description: successDesc, variant: "success" });
      }
      return result;
    } catch (err) {
      toast({
        title: errorTitle,
        description: err instanceof Error ? err.message : fallbackError,
        variant: "destructive",
      });
      return null;
    }
  };

  const handleEnablePush = () =>
    runAction(
      () => subscribeMutation.mutateAsync({ reminderTimes: times }),
      "Reminders Enabled",
      "You can now update your odometer directly from push notifications.",
      "Could Not Enable",
      "Failed to enable push notifications"
    );

  const handleDisablePush = () =>
    runAction(
      () => unsubscribeMutation.mutateAsync(),
      "Reminders Paused",
      "Push notifications have been disabled for this device.",
      "Action Failed",
      "Failed to disable notifications"
    );

  const handleAddTime = () => {
    if (!newTime || times.includes(newTime) || times.length >= 12) return;
    setTimes([...times, newTime].sort());
  };

  const handleRemoveTime = (target) => {
    if (times.length <= 1) {
      toast({
        title: "Minimum 1 Time",
        description: "Keep at least one reminder time or pause reminders above.",
        variant: "destructive",
      });
      return;
    }
    setTimes(times.filter((t) => t !== target));
  };

  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    const res = await runAction(
      () =>
        isSubscribed
          ? updateScheduleMutation.mutateAsync({ reminderTimes: times, enabled: true })
          : subscribeMutation.mutateAsync({ reminderTimes: times }),
      "Schedule Saved",
      `Reminders set for ${times.join(", ")}`,
      "Save Failed",
      "Failed to save reminder schedule"
    );
    if (res) onOpenChange(false);
  };

  const handleSendTest = async () => {
    const res = await runAction(
      () => sendTestMutation.mutateAsync(),
      null,
      null,
      "Test Failed",
      "Could not send test notification"
    );
    if (!res) return;
    toast(
      res.sent > 0
        ? {
            title: "Test Notification Sent",
            description: "Check your notification shade and try replying with an odometer reading.",
            variant: "success",
          }
        : {
            title: "No Active Devices",
            description: "Enable push reminders on this device first.",
            variant: "destructive",
          }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md w-[92vw] sm:w-full p-4 sm:p-6 rounded-2xl">
        <DialogHeader className="space-y-2 pb-3 border-b border-border/40 text-left">
          <div className="flex items-center justify-between gap-2">
            <DialogTitle className="flex items-center gap-2 text-base font-semibold">
              <Bell className="h-4 w-4 text-teal-500" />
              Odometer Push Reminders
            </DialogTitle>
            <Badge
              variant="outline"
              className={
                isSubscribed
                  ? "bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30 text-[10px]"
                  : "text-[10px] text-muted-foreground"
              }
            >
              {isLoading ? "Checking..." : isSubscribed ? "Active" : "Off"}
            </Badge>
          </div>
          <DialogDescription className="text-xs">
            Get reminded to update your odometer.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSaveSchedule} className="space-y-4 pt-2">
          {/* Device Status Toggle */}
          <div className="rounded-xl border border-border bg-secondary/30 p-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-foreground">
                {isSubscribed ? "Notifications Enabled" : "Notifications Disabled"}
              </p>
              <p className="text-[11px] text-muted-foreground truncate">
                {isSubscribed
                  ? `${settings?.subscriptionCount || 1} device(s) subscribed`
                  : "Enable on this device to receive reminders"}
              </p>
            </div>
            {isSubscribed ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDisablePush}
                disabled={isBusy}
                className="gap-1.5 text-xs shrink-0"
              >
                <BellOff className="h-3.5 w-3.5" />
                Pause
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={handleEnablePush}
                disabled={isBusy}
                className="gap-1.5 text-xs shrink-0"
              >
                <Bell className="h-3.5 w-3.5" />
                Enable
              </Button>
            )}
          </div>

          {/* Flexible Daily Schedule Times */}
          <div className="space-y-2">
            <Label className="text-xs font-medium">
              Daily Reminder Times ({times.length}/day)
            </Label>
            <div className="flex flex-wrap gap-2">
              {times.map((time) => (
                <div
                  key={time}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary/40 px-2.5 py-1 text-xs font-semibold tabular-nums"
                >
                  <span>{time}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveTime(time)}
                    className="text-muted-foreground hover:text-destructive transition-colors"
                    aria-label={`Remove ${time}`}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <Input
                type="time"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className="h-9 text-xs tabular-nums flex-1"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddTime}
                className="h-9 gap-1 text-xs shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Time
              </Button>
            </div>
          </div>

          {/* Test Button */}
          {isSubscribed && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleSendTest}
              disabled={sendTestMutation.isPending}
              className="w-full gap-1.5 text-xs"
            >
              <Send className="h-3.5 w-3.5" />
              {sendTestMutation.isPending ? "Sending..." : "Send Test Notification Now"}
            </Button>
          )}

          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isBusy}>
              Close
            </Button>
            <Button type="submit" disabled={isBusy} className="gap-1.5">
              <Check className="h-4 w-4" />
              {isBusy ? "Saving..." : "Save Schedule"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

