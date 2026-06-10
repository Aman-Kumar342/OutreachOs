import { Inject, Injectable, Logger } from "@nestjs/common";
import type { Runnable } from "@langchain/core/runnables";
import { eq } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import { BudgetGuardService } from "../runtime/budget-guard.service";
import { ModelResolverService } from "./model-resolver.service";

export interface AgentInput {
  orgId: string;
  agentKind: string;
  leadId?: string;
  tier?: string;
  /** Arbitrary payload the graph reads from state. */
  payload: Record<string, unknown>;
}

export interface AgentResult<T = unknown> {
  data: T;
  agentRunId: string;
  inputTokens: number;
  outputTokens: number;
  costCents: number;
  latencyMs: number;
}

@Injectable()
export class AgentRunnerService {
  private readonly logger = new Logger(AgentRunnerService.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly models: ModelResolverService,
    private readonly budget: BudgetGuardService,
  ) {}

  /**
   * Run a LangGraph agent graph. Tracks the run in agent_runs, enforces budget,
   * and returns the typed result.
   */
  async run<T>(
    graph: Runnable,
    input: AgentInput,
  ): Promise<AgentResult<T>> {
    const config = this.models.getConfig(input.agentKind);
    const estimateCents = config.provider === "bedrock" ? 5 : 1;
    const guard = this.budget.getGuard();
    await guard.check(input.orgId, config.provider, estimateCents);
    // The check() reservation MUST be settled on every exit path or it leaks budget forever.
    let settled = false;

    const [agentRun] = await this.db
      .insert(schema.agentRuns)
      .values({
        organizationId: input.orgId,
        agent: input.agentKind as any,
        leadId: input.leadId,
        model: config.model,
        tier: (input.tier as any) ?? null,
        status: "running" as any,
        inputRef: input.payload,
        startedAt: new Date(),
      })
      .returning({ id: schema.agentRuns.id });

    const startMs = Date.now();
    let inputTokens = 0;
    let outputTokens = 0;

    try {
      const result = await graph.invoke({
        ...input.payload,
        orgId: input.orgId,
        agentKind: input.agentKind,
        tier: input.tier,
      });

      const latencyMs = Date.now() - startMs;
      inputTokens = result?.__tokenUsage?.input ?? 0;
      outputTokens = result?.__tokenUsage?.output ?? 0;
      const costCents = this.estimateCost(config.provider, inputTokens, outputTokens);

      await guard.record(input.orgId, config.provider, costCents);
      settled = true;

      await this.db
        .update(schema.agentRuns)
        .set({
          status: "succeeded" as any,
          outputRef: result,
          inputTokens,
          outputTokens,
          costCents: BigInt(costCents),
          latencyMs,
          finishedAt: new Date(),
        })
        .where(
          eq(schema.agentRuns.id, agentRun.id),
        );

      this.logger.log(
        `Agent ${input.agentKind} completed in ${latencyMs}ms (${inputTokens}+${outputTokens} tokens, ~${costCents}¢)`,
      );

      return {
        data: result as T,
        agentRunId: agentRun.id,
        inputTokens,
        outputTokens,
        costCents,
        latencyMs,
      };
    } catch (err) {
      const latencyMs = Date.now() - startMs;
      const message = err instanceof Error ? err.message : String(err);

      await this.db
        .update(schema.agentRuns)
        .set({
          status: "failed" as any,
          error: message,
          latencyMs,
          finishedAt: new Date(),
        })
        .where(
          eq(schema.agentRuns.id, agentRun.id),
        );

      this.logger.error(`Agent ${input.agentKind} failed: ${message}`);
      throw err;
    } finally {
      // Settle the reservation to 0 if the success path didn't already settle it to the real cost.
      if (!settled) {
        try { await guard.record(input.orgId, config.provider, 0); } catch { /* best-effort reclaim */ }
      }
    }
  }

  private estimateCost(provider: string, inputTokens: number, outputTokens: number): number {
    if (provider === "bedrock") {
      return Math.ceil((inputTokens * 3 + outputTokens * 15) / 1_000_000 * 100);
    }
    // DeepSeek V4 Pro approximate rates.
    return Math.ceil((inputTokens * 0.55 + outputTokens * 2.19) / 1_000_000 * 100);
  }
}
