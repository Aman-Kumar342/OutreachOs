import { z } from "zod";

export const LeadsFilterSchema = z.object({
  tier: z.enum(["A", "B", "C", "D"]).optional(),
  stage: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.string().optional(),
  sort: z.enum(["overall_score", "ai_opportunity_score", "budget_score", "created_at"]).default("overall_score"),
  order: z.enum(["asc", "desc"]).default("desc"),
});

export type LeadsFilter = z.infer<typeof LeadsFilterSchema>;
