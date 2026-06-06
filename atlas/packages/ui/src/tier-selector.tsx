"use client";
import * as React from "react";
import type { Tier } from "@atlas/core";
import { cn } from "./cn";

/**
 * The signature ATLAS UI control: tier cards that are independently togglable.
 * Single source of truth â€” used on Discover, Campaigns, and any search panel.
 * Enforces the invariant: minimum one tier must be selected.
 */

interface TierMeta {
  tier: Tier;
  title: string;
  segment: string;
  employees: string;
  budget: string;
  examples: string;
}

const TIERS: readonly TierMeta[] = [
  {
    tier: "A",
    title: "Tier A",
    segment: "Established",
    employees: "5â€“200 emp",
    budget: "$1kâ€“$10k+",
    examples: "Dental Â· Law Â· HVAC Â· Real Estate",
  },
  {
    tier: "B",
    title: "Tier B",
    segment: "Small business",
    employees: "1â€“20 emp",
    budget: "$500â€“$3k",
    examples: "Consultants Â· Coaches Â· Recruiters",
  },
  {
    tier: "C",
    title: "Tier C",
    segment: "Solopreneur",
    employees: "1 emp",
    budget: "$200â€“$1k",
    examples: "Creators Â· YouTubers Â· Newsletters",
  },
  {
    tier: "D",
    title: "Tier D",
    segment: "No website",
    employees: "â€”",
    budget: "$500â€“$3k",
    examples: "Restaurants Â· Trades Â· Local services",
  },
];

export interface TierSelectorProps {
  value: Tier[];
  onChange: (next: Tier[]) => void;
  className?: string;
}

export function TierSelector({ value, onChange, className }: TierSelectorProps) {
  const selected = new Set(value);

  const toggle = (t: Tier) => {
    const next = new Set(selected);
    if (next.has(t)) {
      // Enforce minimum 1.
      if (next.size === 1) return;
      next.delete(t);
    } else {
      next.add(t);
    }
    onChange(Array.from(next).sort() as Tier[]);
  };

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4",
        className,
      )}
      role="group"
      aria-label="Prospect tier selector"
    >
      {TIERS.map((t) => {
        const isOn = selected.has(t.tier);
        return (
          <button
            key={t.tier}
            type="button"
            aria-pressed={isOn}
            onClick={() => toggle(t.tier)}
            className={cn(
              "relative rounded-xl border bg-card p-4 text-left transition-all",
              "hover:border-foreground/30 focus:outline-none focus:ring-2 focus:ring-ring",
              isOn
                ? "border-foreground/60 bg-foreground/[0.04] shadow-sm ring-1 ring-foreground/20"
                : "border-border/60 opacity-70",
            )}
          >
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {isOn ? "Selected" : "Click to add"}
              </span>
              <span
                aria-hidden
                className={cn(
                  "h-2 w-2 rounded-full transition-colors",
                  isOn ? "bg-emerald-500" : "bg-muted",
                )}
              />
            </div>
            <div className="mt-2 text-base font-semibold">{t.title}</div>
            <div className="text-sm text-muted-foreground">{t.segment}</div>
            <div className="mt-3 grid gap-0.5 text-xs">
              <div>
                <span className="text-muted-foreground">Size:</span> {t.employees}
              </div>
              <div>
                <span className="text-muted-foreground">Budget:</span> {t.budget}
              </div>
            </div>
            <div className="mt-3 text-xs text-muted-foreground">{t.examples}</div>
          </button>
        );
      })}
    </div>
  );
}
