import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Inject, Logger } from "@nestjs/common";
import type { Job } from "bullmq";
import { eq } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import { classifyTier } from "@atlas/core";

interface ClassifyJobData {
  kind: "classify";
  organizationId: string;
  companyId: string;
}

@Processor("enrich")
export class ClassifyProcessor extends WorkerHost {
  private readonly logger = new Logger(ClassifyProcessor.name);

  constructor(@Inject(DRIZZLE) private readonly db: Db) {
    super();
  }

  async process(job: Job<ClassifyJobData>): Promise<void> {
    if (job.data.kind !== "classify") return;

    const { companyId } = job.data;

    const [company] = await this.db
      .select({
        id: schema.companies.id,
        hasWebsite: schema.companies.hasWebsite,
        employeeCount: schema.companies.employeeCount,
        employeeRange: schema.companies.employeeRange,
        industry: schema.companies.industry,
      })
      .from(schema.companies)
      .where(eq(schema.companies.id, companyId))
      .limit(1);

    if (!company) return;

    const decision = classifyTier({
      hasWebsite: company.hasWebsite,
      employeeCount: company.employeeCount,
      employeeRange: company.employeeRange,
      industry: company.industry,
    });

    await this.db
      .update(schema.companies)
      .set({ tier: decision.tier })
      .where(eq(schema.companies.id, company.id));

    if (decision.confidence < 0.6) {
      this.logger.warn(`Low-confidence tier for company ${company.id}: ${decision.rule} (${decision.confidence})`);
    }
  }
}
