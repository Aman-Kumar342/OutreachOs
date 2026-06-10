import { z } from "zod";

export const DiscoverInputSchema = z.object({
  tiers: z.array(z.enum(["A", "B", "C", "D"])).min(1, "At least one tier required"),
  countries: z.array(z.string()).default([]),
  aiGaps: z.array(z.string()).default([]),
  minScore: z.number().int().min(0).max(100).default(0),
  query: z.string().optional(),
  /** Data source to scrape (from the planner). Defaults per-tier if omitted. */
  source: z.enum(["apollo", "google_maps", "linkedin", "twitter", "facebook", "directory"]).optional(),
  /** Structured filters from the planner (titles, employees, signals, etc.). */
  filters: z.record(z.any()).optional(),
});

export type DiscoverInput = z.infer<typeof DiscoverInputSchema>;
