"use client";

import React from "react";
import { AccountCard } from "@/components/settings/account-card";
import { AppearanceCard } from "@/components/settings/appearance-card";
import { ExportDataCard } from "@/components/settings/export-data-card";
import { BackupRestoreCard } from "@/components/settings/backup-restore-card";
import { WidgetTokenCard } from "@/components/settings/widget-token-card";
import { AboutCard } from "@/components/settings/about-card";

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-12">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Settings</h1>
        <p className="text-muted-foreground text-xs sm:text-sm">
          Manage your account, appearance, data exports, and backups.
        </p>
      </div>

      <AccountCard />
      <AppearanceCard />
      <ExportDataCard />
      <BackupRestoreCard />
      <WidgetTokenCard />
      <AboutCard />
    </div>
  );
}
