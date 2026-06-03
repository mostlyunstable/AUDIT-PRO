"use client";

import { ArrowLeft, Home, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface SiteHeaderProps {
  onHome: () => void;
  onNewAudit?: () => void;
  showBack?: boolean;
  onBack?: () => void;
  backLabel?: string;
  actions?: React.ReactNode;
}

export function SiteHeader({
  onHome,
  onNewAudit,
  showBack,
  onBack,
  backLabel = "Back",
  actions,
}: SiteHeaderProps) {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 border-b border-zinc-800/50 bg-zinc-950/80 backdrop-blur-lg">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between">
        <div className="flex items-center gap-3 sm:gap-4">
          {showBack && onBack && (
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white transition-colors"
              aria-label={backLabel}
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">{backLabel}</span>
            </button>
          )}
          <button
            onClick={onHome}
            className="flex items-center gap-2.5 hover:opacity-80 transition-opacity"
            aria-label="Go to homepage"
          >
            <div className="w-7 h-7 rounded-md bg-zinc-800 border border-zinc-700 flex items-center justify-center">
              <span className="text-zinc-300 font-semibold text-xs tracking-tight">AP</span>
            </div>
            <span className="font-semibold text-white text-sm tracking-tight">AuditPro</span>
          </button>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {actions}
          {onNewAudit && (
            <Button
              onClick={onNewAudit}
              variant="ghost"
              size="sm"
              className="text-zinc-400 hover:text-white"
            >
              <RotateCcw className="h-4 w-4" />
              <span className="hidden sm:inline">New Audit</span>
            </Button>
          )}
          <button
            onClick={onHome}
            className="hidden sm:flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white transition-colors"
            aria-label="Go to homepage"
          >
            <Home className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
