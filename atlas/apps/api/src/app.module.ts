import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerModule, ThrottlerGuard } from "@nestjs/throttler";
import { AtlasConfigModule } from "./config/config.module";
import { DrizzleModule } from "./drizzle/drizzle.module";
import { AuthModule } from "./auth/auth.module";
import { HealthModule } from "./health/health.module";
import { LeadsModule } from "./leads/leads.module";
import { DiscoverModule } from "./discover/discover.module";
import { WebhooksModule } from "./webhooks/webhooks.module";
import { QueueModule } from "./queue/queue.module";
import { RuntimeModule } from "./runtime/runtime.module";
import { PipelineModule } from "./pipeline/pipeline.module";
import { AgentsModule } from "./agents/agents.module";
import { CrmModule } from "./crm/crm.module";
import { CampaignsModule } from "./campaigns/campaigns.module";
import { ConnectorsModule } from "./connectors-api/connectors.module";
import { DashboardModule } from "./dashboard/dashboard.module";
import { OutreachModule } from "./outreach/outreach.module";
import { ReportsModule } from "./reports/reports.module";
import { BusinessModule } from "./business/business.module";
import { AnalysisControlModule } from "./agents/analysis-control.service";
import { AiModule } from "./ai/ai-key.service";
import { SendingModule } from "./sending/sending.module";
import { SuppressionModule } from "./suppression/suppression.module";
import { ScoutModule } from "./scout/scout.module";
import { LinkedinModule } from "./linkedin/linkedin.module";

@Module({
  imports: [
    // Global rate limiting (DDoS mitigation): 200 requests / minute / IP.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 200 }]),
    AtlasConfigModule,
    DrizzleModule,
    AuthModule,
    HealthModule,
    AnalysisControlModule,
    AiModule,
    SendingModule,
    SuppressionModule,
    QueueModule,
    RuntimeModule,
    LeadsModule,
    DiscoverModule,
    ScoutModule,
    LinkedinModule,
    WebhooksModule,
    PipelineModule,
    AgentsModule,
    CrmModule,
    CampaignsModule,
    ConnectorsModule,
    DashboardModule,
    OutreachModule,
    ReportsModule,
    BusinessModule,
  ],
  providers: [
    // Apply the rate limiter to every route.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
