import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Inject, Logger } from "@nestjs/common";
import type { Job } from "bullmq";
import { eq } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import { scoreLead } from "@atlas/core";
import { WORKER_OPTS } from "../queue/queue.constants";
import { AnalysisControlService } from "../agents/analysis-control.service";

interface ScoreJobData {
  kind: "score";
  organizationId: string;
  leadId: string;
  dimensions?: {
    icp: number;
    opportunity: number;
    budget: number;
    aiReadiness: number;
    automationPotential: number;
  };
}

@Processor("scoring", WORKER_OPTS)
export class ScoreProcessor extends WorkerHost {
  private readonly logger = new Logger(ScoreProcessor.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly control: AnalysisControlService,
  ) {
    super();
  }

  async process(job: Job<ScoreJobData>): Promise<void> {
    if (job.data.kind !== "score") return;

    const { leadId, organizationId: orgId } = job.data;

    // Stop All: skip scoring jobs enqueued before a stop request.
    if (this.control.isStopped(orgId, job.timestamp)) return;

    const [lead] = await this.db
      .select({
        id: schema.leads.id,
        orgId: schema.leads.organizationId,
        tier: schema.leads.tier,
        primaryContactId: schema.leads.primaryContactId,
      })
      .from(schema.leads)
      .where(eq(schema.leads.id, leadId))
      .limit(1);

    if (!lead) {
      this.logger.warn(`Lead not found: ${leadId}`);
      return;
    }

    const dims = job.data.dimensions ?? {
      icp: 0, opportunity: 0, budget: 0, aiReadiness: 0, automationPotential: 0,
    };

    let hasEmail = false;
    let decisionMakerFound = false;
    if (lead.primaryContactId) {
      const [c] = await this.db
        .select({ email: schema.contacts.email, isDecisionMaker: schema.contacts.isDecisionMaker })
        .from(schema.contacts)
        .where(eq(schema.contacts.id, lead.primaryContactId))
        .limit(1);
      hasEmail = Boolean(c?.email);
      decisionMakerFound = Boolean(c?.isDecisionMaker);
    }

    const result = scoreLead({
      tier: lead.tier,
      dimensions: dims,
      priority: { hasEmail, decisionMakerFound, lastBuyingSignalAt: null },
    });

    await this.db.transaction(async (tx) => {
      await tx.insert(schema.leadScores).values({
        organizationId: lead.orgId,
        leadId: lead.id,
        tier: lead.tier,
        icpScore: String(result.dimensions.icp),
        opportunityScore: String(result.dimensions.opportunity),
        budgetScore: String(result.dimensions.budget),
        aiReadinessScore: String(result.dimensions.aiReadiness),
        automationPotentialScore: String(result.dimensions.automationPotential),
        priorityScore: String(result.priority),
        overallScore: String(result.overall),
        weights: result.rationale.weights,
        rationale: result.rationale,
      });

      await tx
        .update(schema.leads)
        .set({
          overallScore: String(result.overall),
          priorityScore: String(result.priority),
          budgetScore: String(result.dimensions.budget),
        })
        .where(eq(schema.leads.id, lead.id));

      await tx.insert(schema.activities).values({
        organizationId: lead.orgId,
        leadId: lead.id,
        actorType: "system",
        verb: "lead_scored",
        meta: { overall: result.overall, priority: result.priority, band: result.rationale.band },
      });
    });

    this.logger.log(`Scored lead ${leadId}: overall=${result.overall} (${result.rationale.band})`);
  }
}
