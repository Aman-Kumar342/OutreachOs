export const QUEUE_NAMES = [
  "discovery",
  "enrich",
  "analysis",
  "opportunity",
  "scoring",
  "outreach",
  "sequence",
  "reply_poll",
  "reports",
  "schedule",
  "maintenance",
  // LinkedIn outreach sequence (connect → status poll → message), gated by the L2 guardrail.
  "linkedin_sequence",
] as const;

export type QueueName = (typeof QUEUE_NAMES)[number];

export const FLOW_PRODUCER = Symbol("FLOW_PRODUCER");

/**
 * Shared BullMQ worker options tuned to MINIMIZE idle Redis commands (so free
 * Redis tiers like Upstash don't hit command caps). Defaults poll very often;
 * these block longer and check for stalled jobs far less frequently.
 *  - drainDelay 60s: block on BRPOPLPUSH for 60s instead of 5s (12× fewer re-polls)
 *  - stalledInterval 5min: stalled-job sweep every 5min instead of 30s (10× fewer)
 */
export const WORKER_OPTS = {
  concurrency: 4,
  drainDelay: 60,
  stalledInterval: 300_000,
  maxStalledCount: 2,
} as const;

export const DEFAULT_JOB_OPTIONS = {
  attempts: 3,
  backoff: { type: "exponential" as const, delay: 2000 },
  removeOnComplete: { count: 1000 },
  removeOnFail: { count: 5000 },
};

export const QUEUE_CONCURRENCY: Record<QueueName, number> = {
  discovery: 8,
  enrich: 16,
  analysis: 6,
  opportunity: 6,
  scoring: 16,
  outreach: 6,
  sequence: 4,
  reply_poll: 2,
  reports: 2,
  schedule: 4,
  maintenance: 2,
  linkedin_sequence: 2, // low — every action is paced/capped by the guardrail anyway
};
