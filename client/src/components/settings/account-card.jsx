"use client";

import React from "react";
import { useAuthStore } from "@/stores/use-auth-store";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { LogOut, ShieldCheck } from "lucide-react";

export function AccountCard() {
  const { user, logout } = useAuthStore();

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold">Account</CardTitle>
        <CardDescription className="text-xs">Active authentication profile and session</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-border bg-secondary/30">
          <div className="flex items-center gap-3.5">
            <Avatar className="h-11 w-11 border border-border">
              <AvatarImage src={user?.avatar} alt={user?.name || "User Avatar"} />
              <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                {user?.name ? user.name.slice(0, 2).toUpperCase() : "US"}
              </AvatarFallback>
            </Avatar>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <h4 className="font-semibold text-sm text-foreground">{user?.name || "Authenticated User"}</h4>
                <Badge variant="secondary" className="text-[10px] font-medium gap-1 text-teal-600 dark:text-teal-400">
                  <ShieldCheck className="h-3 w-3" />
                  Verified
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">{user?.email || "user@example.com"}</p>
            </div>
          </div>

          <Button variant="outline" size="sm" onClick={logout} className="gap-2 text-destructive hover:text-destructive">
            <LogOut className="h-4 w-4" />
            Sign Out
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
