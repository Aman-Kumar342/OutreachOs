import { ConnectorError, RateLimitedError } from "./errors";
import type {
  CallOptions,
  ConnectorCreds,
  ConnectorRuntime,
} from "./types";

/**
 * BaseConnector â€” all external service clients extend this so they uniformly
 * support authentication, retry, logging, error handling, and monitoring
 * (the docs/06 requirement). Concrete connectors only implement specific
 * operations; cross-cutting concerns live here.
 */
export abstract class BaseConnector {
  protected readonly orgId: string;
  protected readonly creds: ConnectorCreds;
  protected readonly runtime: ConnectorRuntime;
  /** Subclasses override with their canonical name (e.g. "apify"). */
  protected abstract readonly name: string;

  constructor(orgId: string, creds: ConnectorCreds, runtime: ConnectorRuntime) {
    this.orgId = orgId;
    this.creds = creds;
    this.runtime = runtime;
  }

  /** Subclasses MUST implement so the connector can be monitored. */
  abstract healthcheck(): Promise<boolean>;

  /**
   * Wraps every external call with retry / logging / budget enforcement.
   * Concrete connectors call this as the only path to the network.
   */
  protected async call<T>(
    operation: string,
    fn: () => Promise<T>,
    opts: CallOptions = {},
  ): Promise<T> {
    const maxRetries = opts.retries ?? 3;
    const backoff = opts.backoff ?? "exp";
    const started = Date.now();

    if (opts.estimateCostCents && opts.estimateCostCents > 0) {
      await this.runtime.budget.check(this.orgId, this.name, opts.estimateCostCents);
    }

    let attempt = 0;
    let lastErr: unknown;
    while (attempt <= maxRetries) {
      try {
        const result = await fn();
        const latency = Date.now() - started;
        const cost = opts.postCallCostCents?.() ?? opts.estimateCostCents ?? 0;
        if (cost > 0) {
          await this.runtime.budget.record(this.orgId, this.name, cost);
        }
        await this.runtime.log({
          organizationId: this.orgId,
          connector: this.name,
          operation,
          status: "succeeded",
          retries: attempt,
          latencyMs: latency,
          costCents: cost,
        });
        return result;
      } catch (err) {
        lastErr = err;
        const retriable = isRetriable(err);
        if (!retriable || attempt === maxRetries) break;
        const delay = computeDelay(attempt, backoff, err);
        await sleep(delay);
        attempt++;
      }
    }

    const latency = Date.now() - started;
    const message = lastErr instanceof Error ? lastErr.message : String(lastErr);
    await this.runtime.log({
      organizationId: this.orgId,
      connector: this.name,
      operation,
      status: "failed",
      retries: attempt,
      latencyMs: latency,
      error: message,
    });
    if (lastErr instanceof ConnectorError) throw lastErr;
    throw new ConnectorError(this.name, operation, message, {
      retriable: false,
      cause: lastErr,
    });
  }
}

function isRetriable(err: unknown): boolean {
  if (err instanceof ConnectorError) return err.retriable;
  // Network-ish errors default to retriable; auth / 4xx (non-429) do not.
  if (err && typeof err === "object" && "code" in err) {
    const code = (err as { code?: string }).code;
    if (code && ["ETIMEDOUT", "ECONNRESET", "ECONNREFUSED", "EAI_AGAIN"].includes(code)) {
      return true;
    }
  }
  return false;
}

function computeDelay(attempt: number, backoff: "exp" | "fixed", err: unknown): number {
  if (err instanceof RateLimitedError && err.retryAfterMs) return err.retryAfterMs;
  if (backoff === "fixed") return 500;
  // Exponential with full jitter; cap at 30s.
  const base = Math.min(30_000, 500 * 2 ** attempt);
  return Math.floor(Math.random() * base);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
