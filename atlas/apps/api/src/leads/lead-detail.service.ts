import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { eq, and, desc, inArray, isNull } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";

@Injectable()
export class LeadDetailService {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  async getById(orgId: string, leadId: string) {
    const [lead] = await this.db
      .select()
      .from(schema.leads)
      .where(and(eq(schema.leads.id, leadId), eq(schema.leads.organizationId, orgId)))
      .limit(1);
    if (!lead) throw new NotFoundException("Lead not found");

    const [company] = await this.db
      .select()
      .from(schema.companies)
      .where(eq(schema.companies.id, lead.companyId))
      .limit(1);

    let contact = null;
    if (lead.primaryContactId) {
      const [c] = await this.db
        .select()
        .from(schema.contacts)
        .where(eq(schema.contacts.id, lead.primaryContactId))
        .limit(1);
      contact = c ?? null;
    }

    const [latestScore] = await this.db
      .select()
      .from(schema.leadScores)
      .where(eq(schema.leadScores.leadId, leadId))
      .orderBy(desc(schema.leadScores.createdAt))
      .limit(1);

    return { lead, company, contact, latestScore };
  }

  /** Leads (with company info) for bulk website-audit enqueue. */
  async listForAudit(orgId: string, limit = 300) {
    return this.db
      .select({
        leadId: schema.leads.id,
        tier: schema.leads.tier,
        companyName: schema.companies.name,
        websiteUrl: schema.companies.websiteUrl,
        hasWebsite: schema.companies.hasWebsite,
        industry: schema.companies.industry,
      })
      .from(schema.leads)
      .innerJoin(schema.companies, eq(schema.leads.companyId, schema.companies.id))
      .where(and(eq(schema.leads.organizationId, orgId), eq(schema.leads.status, "active" as any)))
      .limit(limit);
  }

  /** Leads for audit, filtered by the search query that produced them (null = ungrouped). */
  async listForAuditByQuery(orgId: string, query: string | null, limit = 500) {
    return this.db
      .select({
        leadId: schema.leads.id,
        tier: schema.leads.tier,
        companyName: schema.companies.name,
        websiteUrl: schema.companies.websiteUrl,
        hasWebsite: schema.companies.hasWebsite,
        industry: schema.companies.industry,
      })
      .from(schema.leads)
      .innerJoin(schema.companies, eq(schema.leads.companyId, schema.companies.id))
      .where(
        and(
          eq(schema.leads.organizationId, orgId),
          eq(schema.leads.status, "active" as any),
          query === null ? isNull(schema.leads.discoveryQuery) : eq(schema.leads.discoveryQuery, query),
        ),
      )
      .limit(limit);
  }

  /** Clear queued AND in-progress analysis status (used by Stop All). */
  async resetInFlight(orgId: string) {
    const rows = await this.db
      .update(schema.leads)
      .set({ analysisStatus: null })
      .where(
        and(
          eq(schema.leads.organizationId, orgId),
          inArray(schema.leads.analysisStatus, ["queued", "analyzing"]),
        ),
      )
      .returning({ id: schema.leads.id });
    return rows.length;
  }

  /** Set outreach_status on a batch of leads (UI reflects immediately). */
  async setOutreachStatus(orgId: string, leadIds: string[], status: string) {
    if (leadIds.length === 0) return;
    await this.db
      .update(schema.leads)
      .set({ outreachStatus: status })
      .where(and(eq(schema.leads.organizationId, orgId), inArray(schema.leads.id, leadIds)));
  }

  /** Leads whose analysis is done, for bulk outreach prep by search query (null = ungrouped). */
  async listForOutreachPrep(orgId: string, query: string | null, limit = 200) {
    return this.db
      .select({ leadId: schema.leads.id })
      .from(schema.leads)
      .where(
        and(
          eq(schema.leads.organizationId, orgId),
          eq(schema.leads.status, "active" as any),
          eq(schema.leads.analysisStatus, "done"),
          query === null ? isNull(schema.leads.discoveryQuery) : eq(schema.leads.discoveryQuery, query),
        ),
      )
      .limit(limit);
  }

  /** Mark a batch of leads as queued for analysis (so the UI reflects it immediately). */
  async markQueued(orgId: string, leadIds: string[]) {
    if (leadIds.length === 0) return;
    await this.db
      .update(schema.leads)
      .set({ analysisStatus: "queued" })
      .where(and(eq(schema.leads.organizationId, orgId), inArray(schema.leads.id, leadIds)));
  }

  async getAudit(orgId: string, leadId: string) {
    const rows = await this.db
      .select()
      .from(schema.websiteAudits)
      .where(and(
        eq(schema.websiteAudits.leadId, leadId),
        eq(schema.websiteAudits.organizationId, orgId),
      ))
      .orderBy(desc(schema.websiteAudits.createdAt))
      .limit(1);
    return rows[0] ?? null;
  }

  /** Full contact dossier for a lead: best contact + all discovered emails/people/socials. */
  async getContactDossier(orgId: string, leadId: string) {
    const [lead] = await this.db
      .select({ companyId: schema.leads.companyId, primaryContactId: schema.leads.primaryContactId })
      .from(schema.leads)
      .where(and(eq(schema.leads.id, leadId), eq(schema.leads.organizationId, orgId)))
      .limit(1);
    if (!lead) return null;

    // The lead's primary contact, else any contact for the company.
    let contact = null as any;
    if (lead.primaryContactId) {
      [contact] = await this.db.select().from(schema.contacts).where(eq(schema.contacts.id, lead.primaryContactId)).limit(1);
    }
    if (!contact) {
      [contact] = await this.db.select().from(schema.contacts).where(eq(schema.contacts.companyId, lead.companyId)).limit(1);
    }

    const [company] = await this.db
      .select({ phone: schema.companies.phone, socials: schema.companies.socials, websiteUrl: schema.companies.websiteUrl })
      .from(schema.companies)
      .where(eq(schema.companies.id, lead.companyId))
      .limit(1);

    if (!contact) {
      return { contact: null, allEmails: [], people: [], socials: (company?.socials as any) ?? {}, sources: [], phone: company?.phone ?? null, website: company?.websiteUrl ?? null };
    }
    const raw = (contact.raw ?? {}) as any;
    return {
      contact: { fullName: contact.fullName, title: contact.title, email: contact.email, emailStatus: contact.emailStatus, phone: contact.phone },
      allEmails: raw.allEmails ?? (contact.email ? [{ value: contact.email, status: contact.emailStatus ?? "unknown", source: "contact" }] : []),
      people: raw.people ?? [],
      socials: { ...(company?.socials as any ?? {}), ...(contact.socials as any ?? {}) },
      sources: raw.sources ?? [],
      phone: contact.phone ?? company?.phone ?? null,
      website: company?.websiteUrl ?? null,
    };
  }

  async getOutreachDrafts(orgId: string, leadId: string) {
    return this.db
      .select()
      .from(schema.outreachDrafts)
      .where(and(
        eq(schema.outreachDrafts.leadId, leadId),
        eq(schema.outreachDrafts.organizationId, orgId),
      ))
      .orderBy(schema.outreachDrafts.step);
  }

  async getActivities(orgId: string, leadId: string, limit = 50) {
    return this.db
      .select()
      .from(schema.activities)
      .where(and(
        eq(schema.activities.leadId, leadId),
        eq(schema.activities.organizationId, orgId),
      ))
      .orderBy(desc(schema.activities.createdAt))
      .limit(limit);
  }

  async getCompetitors(orgId: string, companyId: string) {
    return this.db
      .select()
      .from(schema.competitors)
      .where(and(
        eq(schema.competitors.companyId, companyId),
        eq(schema.competitors.organizationId, orgId),
      ));
  }

  async getSocialProfiles(orgId: string, companyId: string) {
    return this.db
      .select()
      .from(schema.socialProfiles)
      .where(and(
        eq(schema.socialProfiles.companyId, companyId),
        eq(schema.socialProfiles.organizationId, orgId),
      ));
  }
}
