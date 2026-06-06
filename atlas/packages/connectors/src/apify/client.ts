/**
 * Sub-layer 1 â€” Apify Connector Client.
 * Wraps the Apify REST API: start runs, poll status, fetch datasets, register
 * webhooks. All calls go through BaseConnector.call() for retry/log/budget.
 */
import { BaseConnector } from "../base/connector";
import { RateLimitedError, AuthError } from "../base/errors";
import type { ConnectorCreds, ConnectorRuntime } from "../base/types";

const API = "https://api.apify.com/v2";

interface ApifyRunResult {
  id: string;
  actId: string;
  status: string;
  defaultDatasetId: string;
  stats?: { inputBodyLen?: number; itemCount?: number };
  startedAt?: string;
  finishedAt?: string;
}

export interface ApifyDatasetItem {
  [key: string]: unknown;
}

export class ApifyClient extends BaseConnector {
  protected readonly name = "apify";
  private token: string;

  constructor(orgId: string, creds: ConnectorCreds, runtime: ConnectorRuntime) {
    super(orgId, creds, runtime);
    this.token = creds.secret;
  }

  async healthcheck(): Promise<boolean> {
    try {
      await this.call("healthcheck", async () => {
        const res = await fetch(`${API}/users/me?token=${this.token}`);
        if (!res.ok) throw new Error(`status ${res.status}`);
      }, { retries: 1 });
      return true;
    } catch {
      return false;
    }
  }

  /** Start an actor run. Returns the Apify run metadata. */
  async runActor(
    actorId: string,
    input: Record<string, unknown>,
    opts?: { memory?: number; timeout?: number; webhookUrl?: string },
  ): Promise<ApifyRunResult> {
    return this.call("runActor", async () => {
      const params = new URLSearchParams({ token: this.token });
      if (opts?.memory) params.set("memory", String(opts.memory));
      if (opts?.timeout) params.set("timeout", String(opts.timeout));
      const url = `${API}/acts/${encodeURIComponent(actorId)}/runs?${params}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      await this.handleError(res, "runActor");
      const body = await res.json();
      const run = body.data as ApifyRunResult;

      if (opts?.webhookUrl) {
        await this.registerWebhook(run.id, opts.webhookUrl);
      }
      return run;
    }, { retries: 2, estimateCostCents: 10 });
  }

  /** Poll until run finishes. Use only as fallback when webhooks are unavailable. */
  async waitForRun(runId: string, pollIntervalMs = 5_000, maxWaitMs = 300_000): Promise<ApifyRunResult> {
    return this.call("waitForRun", async () => {
      const start = Date.now();
      while (Date.now() - start < maxWaitMs) {
        const res = await fetch(`${API}/actor-runs/${runId}?token=${this.token}`);
        await this.handleError(res, "waitForRun");
        const body = await res.json();
        const run = body.data as ApifyRunResult;
        if (["SUCCEEDED", "FAILED", "ABORTED", "TIMED-OUT"].includes(run.status)) {
          return run;
        }
        await new Promise((r) => setTimeout(r, pollIntervalMs));
      }
      throw new Error(`Run ${runId} did not finish within ${maxWaitMs}ms`);
    }, { retries: 1 });
  }

  /** Fetch dataset items with pagination. Streams into a callback for memory efficiency. */
  async fetchDataset(
    datasetId: string,
    onBatch: (items: ApifyDatasetItem[]) => Promise<void>,
    opts?: { limit?: number; batchSize?: number },
  ): Promise<{ totalItems: number }> {
    return this.call("fetchDataset", async () => {
      const batchSize = opts?.batchSize ?? 250;
      let offset = 0;
      let totalItems = 0;
      const maxItems = opts?.limit ?? Infinity;

      while (offset < maxItems) {
        const take = Math.min(batchSize, maxItems - offset);
        const url = `${API}/datasets/${datasetId}/items?token=${this.token}&format=json&offset=${offset}&limit=${take}`;
        const res = await fetch(url);
        await this.handleError(res, "fetchDataset");
        const items = (await res.json()) as ApifyDatasetItem[];
        if (items.length === 0) break;
        await onBatch(items);
        totalItems += items.length;
        offset += items.length;
        if (items.length < take) break;
      }
      return { totalItems };
    }, { retries: 3 });
  }

  /** Get run info (used by webhook handler to verify + get datasetId). */
  async getRun(runId: string): Promise<ApifyRunResult> {
    return this.call("getRun", async () => {
      const res = await fetch(`${API}/actor-runs/${runId}?token=${this.token}`);
      await this.handleError(res, "getRun");
      const body = await res.json();
      return body.data as ApifyRunResult;
    }, { retries: 2 });
  }

  private async registerWebhook(runId: string, url: string): Promise<void> {
    try {
      const res = await fetch(`${API}/webhooks?token=${this.token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventTypes: ["ACTOR.RUN.SUCCEEDED", "ACTOR.RUN.FAILED", "ACTOR.RUN.ABORTED"],
          requestUrl: url,
          condition: { actorRunId: runId },
          isAdHoc: true,
        }),
      });
      if (!res.ok) {
        console.warn(`[apify] webhook registration failed for run ${runId}: ${res.status}`);
      }
    } catch (err) {
      console.warn("[apify] webhook registration error:", err);
    }
  }

  private async handleError(res: Response, op: string): Promise<void> {
    if (res.ok) return;
    if (res.status === 429) {
      const retryAfter = Number(res.headers.get("retry-after") ?? 5) * 1000;
      throw new RateLimitedError("apify", op, retryAfter);
    }
    if (res.status === 401) {
      throw new AuthError("apify", op, "invalid or expired Apify token");
    }
    const text = await res.text().catch(() => "");
    throw new Error(`Apify ${op} ${res.status}: ${text.slice(0, 300)}`);
  }
}
