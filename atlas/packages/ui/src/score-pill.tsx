import * as React from "react";
import { cn } from "./cn";

export interface ScorePillProps {
  score: number;
  className?: string;
  /** Hide the band label for compact contexts. */
  iconOnly?: boolean;
}

/** Color thresholds match docs/10: green â‰¥80, amber 65â€“79, red <65. */
function band(score: number) {
  if (score >= 80) return { label: "Hot", classes: "bg-emerald-500/15 text-emerald-400 ring-emerald-500/30" };
  if (score >= 65) return { label: "Warm", classes: "bg-amber-500/15 text-amber-400 ring-amber-500/30" };
  return { label: "Cold", classes: "bg-rose-500/15 text-rose-400 ring-rose-500/30" };
}

export function ScorePill({ score, className, iconOnly }: ScorePillProps) {
  const rounded = Math.round(score);
  const { label, classes } = band(rounded);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset tabular-nums",
        classes,
        className,
      )}
      title={`Overall score: ${rounded}`}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {rounded}
      {!iconOnly && <span className="text-[10px] opacity-75">{label}</span>}
    </span>
  );
}
