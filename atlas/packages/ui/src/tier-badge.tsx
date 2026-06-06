import * as React from "react";
import type { Tier } from "@atlas/core";
import { cn } from "./cn";

export interface TierBadgeProps {
  tier: Tier;
  className?: string;
}

const STYLES: Record<Tier, string> = {
  A: "bg-violet-500/15 text-violet-300 ring-violet-500/30",
  B: "bg-sky-500/15 text-sky-300 ring-sky-500/30",
  C: "bg-fuchsia-500/15 text-fuchsia-300 ring-fuchsia-500/30",
  D: "bg-orange-500/15 text-orange-300 ring-orange-500/30",
};

export function TierBadge({ tier, className }: TierBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase ring-1 ring-inset tabular-nums",
        STYLES[tier],
        className,
      )}
    >
      Tier&nbsp;{tier}
    </span>
  );
}
