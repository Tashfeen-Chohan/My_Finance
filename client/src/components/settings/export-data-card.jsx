"use client";

import React, { useState } from "react";
import { apiClient, getStoredToken } from "@/services/api-client";
import { useDefaultVehicle } from "@/hooks/use-vehicles-query";
import { env } from "@/env";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useToast } from "@/components/ui/use-toast";
import {
  FileSpreadsheet,
  Printer,
  FileText,
  Loader2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
} from "lucide-react";

const CALENDAR_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function triggerCsvDownload(headers, rows, filename) {
  const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function ExportDataCard() {
  const { toast } = useToast();
  const { defaultVehicleId } = useDefaultVehicle();
  const [reportMonth, setReportMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarYear, setCalendarYear] = useState(() => new Date().getFullYear());
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonthIdx = now.getMonth();
  const [selectedYear, selectedMonthNum] = reportMonth.split("-").map(Number);
  const selectedMonthLabel = new Date(selectedYear, (selectedMonthNum || 1) - 1, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const handleExportFuelCSV = async () => {
    try {
      const res = await apiClient.get("/fuel-expenses");
      const logs = res.data?.data || [];

      if (logs.length === 0) {
        toast({ title: "No Data", description: "No fuel logs found to export" });
        return;
      }

      const headers = ["Date", "Odometer (km)", "Quantity (L)", "Unit Price (PKR)", "Total Cost (PKR)", "Station", "Full Tank"];
      const rows = logs.map((l) => [
        l.date ? new Date(l.date).toLocaleDateString() : "",
        l.odometer || 0,
        l.quantity || 0,
        l.unitPrice || 0,
        l.totalCost || 0,
        `"${(l.stationName || "").replace(/"/g, '""')}"`,
        l.isFullTank ? "Yes" : "No",
      ]);

      triggerCsvDownload(headers, rows, `fuel_expenses_${new Date().toISOString().split("T")[0]}.csv`);
      toast({ title: "CSV Downloaded", description: "Fuel logs exported to CSV" });
    } catch {
      toast({ title: "Export Error", description: "Failed to generate CSV", variant: "destructive" });
    }
  };

  const handleExportMaintenanceCSV = async () => {
    try {
      const res = await apiClient.get("/maintenance");
      const logs = res.data?.data || [];

      if (logs.length === 0) {
        toast({ title: "No Data", description: "No maintenance records found to export" });
        return;
      }

      const headers = ["Date", "Title", "Category", "Workshop", "Odometer (km)", "Total Cost"];
      const rows = logs.map((m) => [
        m.date ? new Date(m.date).toLocaleDateString() : "",
        `"${(m.title || "").replace(/"/g, '""')}"`,
        m.category || "",
        `"${(m.serviceProvider || "").replace(/"/g, '""')}"`,
        m.odometer || 0,
        m.cost ?? m.totalCost ?? 0,
      ]);

      triggerCsvDownload(headers, rows, `maintenance_logs_${new Date().toISOString().split("T")[0]}.csv`);
      toast({ title: "CSV Downloaded", description: "Maintenance records exported to CSV" });
    } catch {
      toast({ title: "Export Error", description: "Failed to generate CSV", variant: "destructive" });
    }
  };

  const handleMonthlyPdfReport = async () => {
    if (!defaultVehicleId) {
      toast({ title: "No Vehicle", description: "Please add or select a default vehicle first.", variant: "destructive" });
      return;
    }

    if (!/^\d{4}-\d{2}$/.test(reportMonth)) {
      toast({ title: "Invalid Month", description: "Please select a valid month (YYYY-MM).", variant: "destructive" });
      return;
    }

    setIsDownloadingPdf(true);
    try {
      const token = getStoredToken();
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const params = new URLSearchParams({
        vehicleId: defaultVehicleId,
        month: reportMonth,
      });
      const response = await fetch(
        `${env.NEXT_PUBLIC_API_URL}/reports/monthly/pdf?${params.toString()}`,
        {
          method: "GET",
          credentials: "include",
          headers,
        }
      );

      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const opened = window.open(url, "_blank");

      if (!opened) {
        const link = document.createElement("a");
        link.href = url;
        link.download = `RideLedger_Report_${reportMonth}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
      }

      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      toast({ title: "PDF Report Ready", description: `Generated analytic report for ${reportMonth}` });
    } catch (err) {
      toast({
        title: "Report Error",
        description: err?.message || "Failed to generate monthly PDF report",
        variant: "destructive",
      });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold">Export Data</CardTitle>
        <CardDescription className="text-xs">Download CSV spreadsheets or print a summary</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap">
          <Button onClick={handleExportFuelCSV} size="sm" className="w-full sm:w-auto gap-2 font-medium">
            <FileSpreadsheet className="h-4 w-4" />
            Fuel Logs (CSV)
          </Button>

          <Button onClick={handleExportMaintenanceCSV} variant="outline" size="sm" className="w-full sm:w-auto gap-2 font-medium">
            <FileSpreadsheet className="h-4 w-4" />
            Maintenance (CSV)
          </Button>

          <Button onClick={() => window.print()} variant="outline" size="sm" className="w-full sm:w-auto gap-2 font-medium">
            <Printer className="h-4 w-4" />
            Print / PDF
          </Button>
        </div>

        <div className="mt-4 pt-4 border-t border-border/60 flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">
              Monthly Report:
            </span>
            <DropdownMenu
              open={calendarOpen}
              onOpenChange={(open) => {
                setCalendarOpen(open);
                if (open && selectedYear) setCalendarYear(selectedYear);
              }}
            >
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-9 min-w-[185px] justify-between gap-2 text-xs font-medium">
                  <span className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                    {selectedMonthLabel}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-50" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-[248px] p-3">
                <div className="flex items-center justify-between mb-2.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setCalendarYear((y) => y - 1)}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="text-xs font-semibold text-foreground">{calendarYear}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    disabled={calendarYear >= currentYear}
                    onClick={() => setCalendarYear((y) => Math.min(currentYear, y + 1))}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {CALENDAR_MONTHS.map((label, idx) => {
                    const value = `${calendarYear}-${String(idx + 1).padStart(2, "0")}`;
                    const isSelected = reportMonth === value;
                    const isCurrentMonth = calendarYear === currentYear && idx === currentMonthIdx;
                    const isFuture =
                      calendarYear > currentYear || (calendarYear === currentYear && idx > currentMonthIdx);
                    return (
                      <button
                        key={value}
                        type="button"
                        disabled={isFuture}
                        onClick={() => {
                          setReportMonth(value);
                          setCalendarOpen(false);
                        }}
                        className={`h-8 rounded-md text-xs font-medium transition-colors ${
                          isSelected
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : isCurrentMonth
                              ? "border border-teal-500/50 text-foreground hover:bg-accent"
                              : "text-foreground hover:bg-accent"
                        } ${isFuture ? "opacity-35 cursor-not-allowed hover:bg-transparent" : "cursor-pointer"}`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <Button
            onClick={handleMonthlyPdfReport}
            disabled={isDownloadingPdf || !reportMonth || !defaultVehicleId}
            variant="secondary"
            size="sm"
            className="w-full sm:w-auto gap-2 font-medium"
          >
            {isDownloadingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
            {isDownloadingPdf ? "Generating PDF..." : "View / Print Monthly PDF"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
