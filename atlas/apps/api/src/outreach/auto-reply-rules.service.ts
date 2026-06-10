import { Inject, Injectable, Logger } from "@nestjs/common";
import { and, asc, eq } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import { SequenceService } from "./sequence.service";
import { SuppressionService } from "../suppression/suppression.service";

export type RuleAction = "suppress" | "stop" | "handoff" | "reschedule" | "draft_reply";
export type MatchType = "keyword" | "regex" | "sentiment" | "any";

export interface ReplyContext {
  leadId: string;
  subject: string;
  body: string;
  sentiment: string;
  contactEmail: string | null;
  companyName: string | null;
}

interface Rule {
  id: string;
  name: string;
  enabled: boolean;
  priority: number;
  matchType: MatchType;
  matchValue: string;
  action: RuleAction;
  actionParam: string | null;
}

// Always-on compliance defaults, evaluated AFTER user rules (highest priority number).
// A hard unsubscribe phrase must suppress even if the classifier mis-rates the sentiment.
const BUILTIN_RULES: Rule[] = [
  {
    id: "builtin-unsubscribe",
    name: "Hard opt-out → suppress",
    enabled: true,
    priority: 9000,
    matchType: "keyword",
    matchValue: "unsubscribe,remove me,take me off,stop emailing,opt out,opt-out,do not contact,don't contact",
    action: "suppress",
    actionParam: null,
  },
];

/**
 * Deterministic auto-reply rules. Evaluated by ReplyRoutingService on every real
 * inbound reply BEFORE the default sentiment routing. First match (by priority)
 * wins and fully handles the lead; if nothing matches, default routing runs.
 */
@Injectable()
export class AutoReplyRulesService {
  private readonly logger = new Logger(AutoReplyRulesService.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly sequence: SequenceService,
    private readonly suppressions: SuppressionService,
  ) {}

  // ---- CRUD ----------------------------------------------------------------

  async list(orgId: string) {
    return this.db
      .select()
      .from(schema.autoReplyRules)
      .where(eq(schema.autoReplyRules.organizationId, orgId))
      .orderBy(asc(schema.autoReplyRules.priority));
  }

  async add(orgId: string, r: Partial<Rule>) {
    const [row] = await this.db
      .insert(schema.autoReplyRules)
      .values({
        organizationId: orgId,
        name: r.name ?? "Untitled rule",
        enabled: r.enabled ?? true,
        priority: r.priority ?? 100,
        matchType: r.matchType ?? "keyword",
        matchValue: r.matchValue ?? "",
        action: r.action ?? "stop",
        actionParam: r.actionParam ?? null,
      })
      .returning();
    return row;
  }

  async update(orgId: string, id: string, patch: Partial<Rule>) {
    const set: Record<string, unknown> = {};
    for (const k of ["name", "enabled", "priority", "matchType", "matchValue", "action", "actionParam"] as const) {
      if (patch[k] !== undefined) {
        const col = k === "matchType" ? "match_type" : k === "matchValue" ? "match_value" : k === "actionParam" ? "action_param" : k;
        set[col] = patch[k];
      }
    }
    if (Object.keys(set).length === 0) return { ok: true };
    await this.db
      .update(schema.autoReplyRules)
      .set(set as any)
      .where(and(eq(schema.autoReplyRules.organizationId, orgId), eq(schema.autoReplyRules.id, id)));
    return { ok: true };
  }

  async remove(orgId: string, id: string) {
    await this.db
      .delete(schema.autoReplyRules)
      .where(and(eq(schema.autoReplyRules.organizationId, orgId), eq(schema.autoReplyRules.id, id)));
    return { ok: true };
  }

  // ---- evaluation ----------------------------------------------------------

  /** Returns the matched rule's action (already applied) or null if nothing matched. */
  async evaluate(orgId: string, ctx: ReplyContext): Promise<{ rule: string; action: RuleAction } | null> {
    const custom = (await this.list(orgId)) as unknown as Rule[];
    // Built-in compliance rules ALWAYS evaluate first — a user can't out-prioritize the hard
    // opt-out rule. Custom rules then run by ascending priority.
    const rules = [...BUILTIN_RULES, ...custom.filter((r) => r.enabled).sort((a, b) => a.priority - b.priority)];
    // Bound the haystack so a pathological regex can't scan an unbounded body (ReDoS mitigation).
    const hay = `${ctx.subject}\n${ctx.body}`.slice(0, 10_000).toLowerCase();

    for (const rule of rules) {
      if (!this.matches(rule, hay, ctx.sentiment)) continue;
      await this.apply(orgId, ctx, rule);
      this.logger.log(`Rule "${rule.name}" matched lead ${ctx.leadId} → ${rule.action}`);
      return { rule: rule.name, action: rule.action };
    }
    return null;
  }

  private matches(rule: Rule, hay: string, sentiment: string): boolean {
    // A blank match value never matches (except matchType 'any') — an empty regex/keyword would
    // otherwise fire on every reply.
    if (rule.matchType !== "any" && !rule.matchValue.trim()) return false;
    switch (rule.matchType) {
      case "any":
        return true;
      case "sentiment":
        return rule.matchValue.toLowerCase().split(",").map((s) => s.trim()).includes(sentiment);
      case "regex":
        try {
          // Cap pattern length as a ReDoS guard; native RegExp can't be interrupted, so bounded
          // pattern + bounded haystack (see evaluate) is the mitigation without a new dependency.
          if (rule.matchValue.length > 200) return false;
          return new RegExp(rule.matchValue, "i").test(hay);
        } catch {
          return false;
        }
      case "keyword":
      default:
        return rule.matchValue
          .toLowerCase()
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .some((kw) => hay.includes(kw));
    }
  }

  private async apply(orgId: string, ctx: ReplyContext, rule: Rule): Promise<void> {
    const { leadId } = ctx;
    switch (rule.action) {
      case "suppress":
        await this.sequence.stop(orgId, leadId, `rule: ${rule.name}`);
        if (ctx.contactEmail) await this.suppressions.add(orgId, ctx.contactEmail, "email", "unsubscribe");
        await this.setStatus(orgId, leadId, "closed_lost");
        break;
      case "stop":
        await this.sequence.stop(orgId, leadId, `rule: ${rule.name}`);
        await this.setStatus(orgId, leadId, "closed_lost");
        break;
      case "handoff":
        await this.sequence.stop(orgId, leadId, `rule: ${rule.name}`);
        await this.setStatus(orgId, leadId, "needs_handoff");
        await this.task(orgId, leadId, `${ctx.companyName ?? "A lead"} — ${rule.name}`, rule.actionParam ?? "Auto-reply rule flagged this for handoff.");
        break;
      case "reschedule": {
        const days = Number.parseInt(rule.actionParam ?? "30", 10) || 30;
        await this.sequence.snooze(orgId, leadId, days, `rule: ${rule.name}`);
        await this.setStatus(orgId, leadId, "sequence_active");
        break;
      }
      case "draft_reply":
        await this.sequence.stop(orgId, leadId, `rule: ${rule.name}`);
        // Surface in the Needs-you / handoff queue so the requested reply is actually seen and
        // drafted (there is no autonomous draft generator — Claude Code / a human writes it).
        await this.setStatus(orgId, leadId, "needs_handoff");
        await this.task(orgId, leadId, `Draft reply — ${ctx.companyName ?? "lead"}`, rule.actionParam ?? "Auto-reply rule requested a drafted reply. Generate one in the Outbox.");
        break;
    }
    await this.db.insert(schema.activities).values({
      organizationId: orgId, leadId, actorType: "system", verb: "auto_reply_rule",
      meta: { rule: rule.name, action: rule.action },
    });
  }

  private async setStatus(orgId: string, leadId: string, status: string) {
    await this.db
      .update(schema.leads)
      .set({ outreachStatus: status, lastActivityAt: new Date() })
      .where(eq(schema.leads.id, leadId));
  }

  private async task(orgId: string, leadId: string, title: string, description: string) {
    await this.db.insert(schema.tasks).values({
      organizationId: orgId, leadId, title, description, status: "open", priority: "high",
    });
  }
}
