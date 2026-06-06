/** A redacted log line for connector_logs. Wires up in worker via a writer fn. */
export interface ConnectorLogLine {
  organizationId: string | null;
  connector: string;
  operation: string;
  status: "queued" | "running" | "succeeded" | "failed" | "partial" | "canceled";
  requestMeta?: Record<string, unknown>;
  responseMeta?: Record<string, unknown>;
  retries: number;
  latencyMs: number;
  costCents?: number;
  error?: string;
}

export type LogWriter = (line: ConnectorLogLine) => Promise<void> | void;

/**
 * Budget guard called BEFORE expensive ops (Apify run, Claude/DeepSeek inference).
 * Implementations consult `usage_ledger` vs `organizations.budget_caps`.
 * Returns true to allow; throws BudgetExceededError to block.
 */
export interface BudgetGuard {
  /** @returns true if within budget; throws BudgetExceededError otherwise. */
  check(orgId: string, connector: string, estimateCents: number): Promise<true>;
  /** Record an actual spend after the call returns. */
  record(orgId: string, connector: string, costCents: number): Promise<void>;
}

export interface ConnectorRuntime {
  log: LogWriter;
  budget: BudgetGuard;
}

export interface CallOptions {
  retries?: number;
  /** Default: exponential w/ jitter. */
  backoff?: "exp" | "fixed";
  idempotencyKey?: string;
  /** Pre-call estimate to feed the budget guard. */
  estimateCostCents?: number;
  /** Actual cost computed post-call (overrides estimate in ledger). */
  postCallCostCents?: () => number;
}

export interface ConnectorCreds {
  /** Decrypted secret (worker-side at call time). */
  secret: string;
  /** Non-secret config. */
  meta?: Record<string, unknown>;
}
