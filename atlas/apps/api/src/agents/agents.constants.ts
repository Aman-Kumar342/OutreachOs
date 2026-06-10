import type { AgentKind } from "@atlas/db";

export type ModelProvider = "bedrock" | "deepseek" | "nvidia";

export interface ModelConfig {
  provider: ModelProvider;
  model: string;
  /** Max output tokens for this agent. */
  maxTokens: number;
  temperature: number;
  /** Per-call timeout (ms). Defaults to 75s in the resolver; raise for longer generations. */
  timeoutMs?: number;
}

/**
 * Model routing table.
 *
 * NOTE (2026-06-06): Bedrock/Claude temporarily disabled — ALL agents run on
 * DeepSeek V4 for now. The previously PII-sensitive agents (icp, social_intel,
 * outreach) use deepseek-v4-pro for quality. To re-enable Claude later, switch
 * those three back to { provider: "bedrock", model: "us.anthropic.claude-sonnet-4-6" }
 * and restore the bedrock branch in model-resolver.service.ts.
 */
export const AGENT_MODEL_MAP: Record<string, ModelConfig> = {
  market_research: {
    provider: "nvidia",
    model: "deepseek-ai/deepseek-v4-flash",
    maxTokens: 2200,
    temperature: 0.3,
  },
  icp: {
    provider: "nvidia",
    model: "deepseek-ai/deepseek-v4-flash",
    maxTokens: 2200,
    temperature: 0.2,
  },
  lead_discovery: {
    provider: "nvidia",
    model: "deepseek-ai/deepseek-v4-flash",
    maxTokens: 1024,
    temperature: 0.1,
  },
  social_intel: {
    provider: "nvidia",
    model: "deepseek-ai/deepseek-v4-flash",
    maxTokens: 2048,
    temperature: 0.2,
  },
  website_analysis: {
    // flash is far faster than pro on NVIDIA's free tier — keeps audits snappy.
    provider: "nvidia",
    model: "deepseek-ai/deepseek-v4-flash",
    maxTokens: 1800,
    temperature: 0.2,
  },
  competitor_intel: {
    provider: "nvidia",
    model: "deepseek-ai/deepseek-v4-flash",
    maxTokens: 2200,
    temperature: 0.3,
  },
  ai_opportunity: {
    provider: "nvidia",
    model: "deepseek-ai/deepseek-v4-flash",
    maxTokens: 1800,
    temperature: 0.2,
  },
  outreach: {
    provider: "nvidia",
    model: "deepseek-ai/deepseek-v4-flash",
    // Longer, richer multi-touch sequences need more room — and more time on the free tier.
    maxTokens: 3600,
    temperature: 0.5,
    timeoutMs: 150_000,
  },
  newsletter: {
    provider: "nvidia",
    model: "deepseek-ai/deepseek-v4-flash",
    maxTokens: 2200,
    temperature: 0.5,
  },
};
