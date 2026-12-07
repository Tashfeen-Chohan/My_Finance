"use client";

import React, { useRef } from "react";
import { useAuthStore } from "@/stores/use-auth-store";
import { apiClient } from "@/services/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/use-toast";
import { Download, Upload } from "lucide-react";

export function BackupRestoreCard() {
  const { user } = useAuthStore();
  const { toast } = useToast();
  const fileInputRef = useRef(null);

  const handleExportBackup = async () => {
    try {
      toast({ title: "Exporting Data", description: "Fetching complete finance records..." });

      const [vehiclesRes, fuelRes, maintenanceRes] = await Promise.all([
        apiClient.get("/vehicles"),
        apiClient.get("/fuel-expenses"),
        apiClient.get("/maintenance"),
      ]);

      const backupData = {
        app: "RideLedger PWA",
        exportedAt: new Date().toISOString(),
        user: { name: user?.name, email: user?.email },
        vehicles: vehiclesRes.data?.data || [],
        fuelExpenses: fuelRes.data?.data || [],
        maintenanceLogs: maintenanceRes.data?.data || [],
      };

      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupData, null, 2));
      const downloadAnchor = document.createElement("a");
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `rideledger_backup_${new Date().toISOString().split("T")[0]}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();

      toast({ title: "Backup Exported", description: "JSON backup file downloaded successfully" });
    } catch (err) {
      toast({
        title: "Export Failed",
        description: err instanceof Error ? err.message : "Could not export backup",
        variant: "destructive",
      });
    }
  };

  const handleImportBackup = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result;
        const parsed = JSON.parse(content);

        if (!parsed.vehicles && !parsed.fuelExpenses && !parsed.maintenanceLogs) {
          throw new Error("Invalid backup file format");
        }

        toast({
          title: "Backup Verified",
          description: `Loaded backup with ${parsed.vehicles?.length || 0} vehicles, ${parsed.fuelExpenses?.length || 0} fuel logs, and ${parsed.maintenanceLogs?.length || 0} maintenance entries.`,
        });
      } catch (err) {
        toast({
          title: "Import Failed",
          description: err instanceof Error ? err.message : "Failed to parse JSON backup",
          variant: "destructive",
        });
      }
    };
    reader.readAsText(file);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold">Backup & Restore</CardTitle>
        <CardDescription className="text-xs">Full JSON snapshot of vehicles, fuel, and maintenance</CardDescription>
      </CardHeader>
      <CardContent>
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleImportBackup}
          accept=".json"
          className="hidden"
        />

        <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap">
          <Button onClick={handleExportBackup} variant="outline" size="sm" className="w-full sm:w-auto gap-2 font-medium">
            <Download className="h-4 w-4" />
            Download JSON Backup
          </Button>

          <Button onClick={() => fileInputRef.current?.click()} variant="outline" size="sm" className="w-full sm:w-auto gap-2 font-medium">
            <Upload className="h-4 w-4" />
            Import JSON Backup
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
