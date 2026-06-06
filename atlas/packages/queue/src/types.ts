import type { Tier } from "@atlas/core";

/**
 * The queue names ATLAS uses (docs/08). Handlers and enqueueing always
 * reference this enum — never a raw string.
 */
export const QUEUE_NAMES = [
  "discovery",
  "enrich",
  "analysis",
  "opportunity",
  "scoring",
  "outreach",
  "reports",
  "schedule",
  "maintenance",
] as const;
export type QueueName = (typeof QUEUE_NAMES)[number];

export interface JobBase {
  organizationId: string;
  tier?: Tier;
  /** For per-stage idempotency. e.g. `audit:lead:<id>`. */
  idempotencyKey?: string;
}

export interface SendOptions {
  /** Pre-computed priority. If omitted, derived from tier + priorityScore. */
  priority?: number;
  /** Absolute time to fire; takes precedence over delaySeconds. */
  startAfter?: Date;
  /** Relative delay in seconds. */
  delaySeconds?: number;
  /** Max retries; defaults set per-queue in pg-boss config. */
  retryLimit?: number;
  /** Idempotency / dedup key passed to pg-boss as `singletonKey`. */
  singletonKey?: string;
}

/**
 * Abstract queue interface so the worker tier never imports pg-boss directly.
 * Lets us swap the backing store (BullMQ/SQS) without touching handlers.
 */
export interface JobQueue {
  /** Connect / migrate the queue store. */
  start(): Promise<void>;

  /** Stop accepting work, drain in-flight, then close. */
  stop(opts?: { graceful?: boolean }): Promise<void>;

  /** Enqueue a single job. Returns the queue store's job id. */
  send<T extends JobBase>(queue: QueueName, data: T, opts?: SendOptions): Promise<string>;

  /** Schedule a recurring job via cron expression. */
  schedule<T extends JobBase>(
    queue: QueueName,
    cron: string,
    data: T,
    opts?: { timezone?: string },
  ): Promise<void>;

  /** Register a worker handler for a queue. */
  work<T extends JobBase>(
    queue: QueueName,
    handler: (job: { id: string; data: T }) => Promise<void>,
    opts?: { concurrency?: number },
  ): Promise<void>;
}
