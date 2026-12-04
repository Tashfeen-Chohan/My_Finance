"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/services/api-client";
import { env } from "@/env";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { Check, Copy, KeyRound, RefreshCw, Smartphone, Trash2 } from "lucide-react";

const WIDGET_TOKEN_KEY = ["widget-token-status"];

export function WidgetTokenCard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [plainToken, setPlainToken] = useState(null);
  const [copiedField, setCopiedField] = useState(null);

  const { data: status, isLoading } = useQuery({
    queryKey: WIDGET_TOKEN_KEY,
    queryFn: async () => {
      const res = await apiClient.get("/settings/widget-token");
      if (!res.success) {
        throw new Error(res.error || "Failed to load widget token status");
      }
      return res.data?.data;
    },
  });

  const generateMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.post("/settings/widget-token", {});
      if (!res.success) {
        throw new Error(res.error || "Failed to generate widget token");
      }
      return res.data?.data;
    },
    onSuccess: (data) => {
      setPlainToken(data?.token || null);
      queryClient.setQueryData(WIDGET_TOKEN_KEY, {
        hasToken: true,
        createdAt: data?.createdAt || new Date().toISOString(),
      });
      toast({
        title: "Widget Token Generated",
        description: "Copy this token into the Android Widget app now. It won't be shown again.",
        variant: "success",
      });
    },
    onError: (err) => {
      toast({
        title: "Generation Failed",
        description: err instanceof Error ? err.message : "Could not generate token",
        variant: "destructive",
      });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.delete("/settings/widget-token");
      if (!res.success) {
        throw new Error(res.error || "Failed to revoke widget token");
      }
      return res.data;
    },
    onSuccess: () => {
      setPlainToken(null);
      queryClient.setQueryData(WIDGET_TOKEN_KEY, { hasToken: false, createdAt: null });
      toast({
        title: "Widget Token Revoked",
        description: "Existing Android widgets using the old token will no longer sync.",
        variant: "success",
      });
    },
    onError: (err) => {
      toast({
        title: "Revoke Failed",
        description: err instanceof Error ? err.message : "Could not revoke token",
        variant: "destructive",
      });
    },
  });

  const handleCopy = async (value, field) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
      toast({ title: "Copied", description: `${field} copied to clipboard` });
    } catch {
      toast({
        title: "Copy Failed",
        description: "Please select and copy the text manually.",
        variant: "destructive",
      });
    }
  };

  const hasToken = Boolean(status?.hasToken);
  const isBusy = generateMutation.isPending || revokeMutation.isPending;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-teal-500" />
            Android Home Screen Widget
          </CardTitle>
          <Badge
            variant="outline"
            className={
              hasToken
                ? "bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30 text-[10px]"
                : "text-[10px] text-muted-foreground"
            }
          >
            {isLoading ? "Checking..." : hasToken ? "Token Active" : "Not Linked"}
          </Badge>
        </div>
        <CardDescription className="text-xs">
          Generate a personal API token to connect your Android Fuel Gauge widgets without browser login.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* API URL helper for Android app setup */}
        <div className="rounded-xl border border-border bg-secondary/30 p-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-muted-foreground">API Base URL</p>
            <p className="text-xs font-mono text-foreground truncate">{env.NEXT_PUBLIC_API_URL}</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleCopy(env.NEXT_PUBLIC_API_URL, "API URL")}
            className="gap-1.5 text-xs shrink-0"
          >
            {copiedField === "API URL" ? <Check className="h-3.5 w-3.5 text-teal-500" /> : <Copy className="h-3.5 w-3.5" />}
            Copy URL
          </Button>
        </div>

        {/* One-time generated token display */}
        {plainToken && (
          <div className="rounded-xl border border-teal-500/40 bg-teal-500/10 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                Save this token now — it will only be shown once
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleCopy(plainToken, "Widget Token")}
                className="gap-1.5 text-xs shrink-0 h-7"
              >
                {copiedField === "Widget Token" ? (
                  <Check className="h-3.5 w-3.5 text-teal-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                Copy
              </Button>
            </div>
            <p className="text-xs font-mono break-all select-all text-foreground bg-background/70 rounded-lg p-2 border border-border/60">
              {plainToken}
            </p>
          </div>
        )}

        {hasToken && status?.createdAt && !plainToken && (
          <p className="text-xs text-muted-foreground">
            Active token created on{" "}
            <span className="font-medium text-foreground">
              {new Date(status.createdAt).toLocaleDateString()}
            </span>
            . Regenerating will replace the previous token.
          </p>
        )}

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            type="button"
            size="sm"
            onClick={() => generateMutation.mutate()}
            disabled={isBusy}
            className="gap-1.5 text-xs"
          >
            {hasToken ? <RefreshCw className="h-3.5 w-3.5" /> : <KeyRound className="h-3.5 w-3.5" />}
            {generateMutation.isPending
              ? "Generating..."
              : hasToken
                ? "Regenerate Token"
                : "Generate Widget Token"}
          </Button>

          {hasToken && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => revokeMutation.mutate()}
              disabled={isBusy}
              className="gap-1.5 text-xs text-destructive hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Revoke
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
