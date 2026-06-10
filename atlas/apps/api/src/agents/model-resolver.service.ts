import { Injectable } from "@nestjs/common";
import { ChatOpenAI } from "@langchain/openai";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { AtlasConfigService } from "../config/config.service";
import { AiKeyService } from "../ai/ai-key.service";
import { AGENT_MODEL_MAP, type ModelConfig } from "./agents.constants";

@Injectable()
export class ModelResolverService {
  constructor(
    private readonly config: AtlasConfigService,
    private readonly aiKey: AiKeyService,
  ) {}

  /**
   * Resolve the LangChain chat model for a given agent kind.
   *
   * NOTE (2026-06-06): Bedrock/Claude temporarily disabled — every agent runs
   * on DeepSeek (OpenAI-compatible API). To re-enable Claude, restore the
   * `if (cfg.provider === "bedrock")` branch using ChatBedrockConverse from
   * "@langchain/aws" and flip the relevant agents in agents.constants.ts.
   */
  async resolve(agentKind: string, orgId?: string, overrides?: Partial<ModelConfig>): Promise<BaseChatModel> {
    const base = AGENT_MODEL_MAP[agentKind];
    if (!base) {
      throw new Error(`Unknown agent kind: ${agentKind}`);
    }
    const cfg = { ...base, ...overrides };

    // NVIDIA key comes from the org's connector credential (Settings → Connectors), env fallback.
    const key = await this.aiKey.resolveKey(orgId);
    return new ChatOpenAI({
      modelName: cfg.model,
      openAIApiKey: key ?? "",
      configuration: { baseURL: this.aiKey.baseUrl },
      maxTokens: cfg.maxTokens,
      temperature: cfg.temperature,
      // Free NVIDIA tier can be very slow/cold — cap each call so a job can't hang forever.
      timeout: cfg.timeoutMs ?? 75_000,
      maxRetries: 0,
    });
  }

  /** Get the static config for cost estimation without instantiating a model. */
  getConfig(agentKind: string): ModelConfig {
    const cfg = AGENT_MODEL_MAP[agentKind];
    if (!cfg) throw new Error(`Unknown agent kind: ${agentKind}`);
    return cfg;
  }
}
