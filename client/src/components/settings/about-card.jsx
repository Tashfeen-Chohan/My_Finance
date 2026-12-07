"use client";

import React from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { CheckCircle2 } from "lucide-react";

export function AboutCard() {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold">About</CardTitle>
        <CardDescription className="text-xs">Application details</CardDescription>
      </CardHeader>
      <CardContent className="divide-y divide-border text-xs text-muted-foreground">
        <div className="flex items-center justify-between py-2.5">
          <span>Version</span>
          <span className="font-mono font-medium text-foreground">v1.0.0</span>
        </div>
        <div className="flex items-center justify-between py-2.5">
          <span>Data Engine</span>
          <span className="font-medium text-foreground flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            TanStack Query v5 + Zustand
          </span>
        </div>
        <div className="flex items-center justify-between py-2.5">
          <span>Offline PWA</span>
          <span className="font-medium text-foreground">Active</span>
        </div>
      </CardContent>
    </Card>
  );
}
