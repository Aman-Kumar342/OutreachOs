import { Module } from "@nestjs/common";
import { ModelResolverService } from "./model-resolver.service";
import { AgentRunnerService } from "./agent-runner.service";
import { EnrichmentModule } from "../enrichment/enrichment.module";
import {
  AnalysisAgentProcessor,
  OpportunityAgentProcessor,
  OutreachAgentProcessor,
  ReportsAgentProcessor,
} from "./agents.processor";

@Module({
  imports: [EnrichmentModule],
  providers: [
    ModelResolverService,
    AgentRunnerService,
    AnalysisAgentProcessor,
    OpportunityAgentProcessor,
    OutreachAgentProcessor,
    ReportsAgentProcessor,
  ],
  exports: [ModelResolverService, AgentRunnerService],
})
export class AgentsModule {}
