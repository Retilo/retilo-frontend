"use client";

import Link from "next/link";
import { Zap } from "lucide-react";
import { useCredits } from "@/components/use-credits";

export function CreditBadge() {
  const { balance, isLoading, isLow } = useCredits();

  if (isLoading || balance === undefined) {
    return (
      <div className="flex items-center gap-1.5 rounded-lg border border-sidebar-border px-2.5 py-1 text-[11px] font-medium text-sidebar-foreground/40">
        <Zap className="size-3" />
        <span>…</span>
      </div>
    );
  }

  if (isLow) {
    return (
      <Link
        href="/dashboard/billing"
        className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-400 transition-colors hover:bg-amber-500/20"
      >
        <Zap className="size-3" />
        <span>{balance.toLocaleString()} credits</span>
        <span className="opacity-70">· Top up →</span>
      </Link>
    );
  }

  return (
    <Link
      href="/dashboard/billing"
      className="flex items-center gap-1.5 rounded-lg border border-sidebar-border px-2.5 py-1 text-[11px] font-medium text-sidebar-foreground/60 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"
    >
      <Zap className="size-3 text-violet-400" />
      <span>{balance.toLocaleString()} credits</span>
    </Link>
  );
}
