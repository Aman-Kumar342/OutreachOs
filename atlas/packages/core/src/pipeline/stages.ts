/**
 * CRM pipeline stages (must mirror the `pipeline_stage` Postgres enum in
 * packages/db/src/schema/enums.ts).
 */
export const PIPELINE_STAGES = [
  "lead_found",
  "qualified",
  "contacted",
  "interested",
  "meeting_booked",
  "proposal_sent",
  "won",
  "lost",
] as const;

export type PipelineStage = (typeof PIPELINE_STAGES)[number];

/**
 * Allowed forward transitions. "lost" is reachable from any non-terminal stage.
 * Anything not listed is rejected by `canTransition` — keeps the pipeline state
 * machine deterministic.
 */
const ALLOWED: Record<PipelineStage, readonly PipelineStage[]> = {
  lead_found: ["qualified", "lost"],
  qualified: ["contacted", "lost"],
  contacted: ["interested", "lost"],
  interested: ["meeting_booked", "lost"],
  meeting_booked: ["proposal_sent", "lost"],
  proposal_sent: ["won", "lost"],
  won: [],
  lost: [],
};

export function canTransition(from: PipelineStage, to: PipelineStage): boolean {
  if (from === to) return false;
  return ALLOWED[from].includes(to);
}

/**
 * Pipeline stage values surfaced as a board layout (left → right).
 * Used by the CRM UI; kept here so it stays in lockstep with the enum order.
 */
export const PIPELINE_BOARD_ORDER: readonly PipelineStage[] = PIPELINE_STAGES;
