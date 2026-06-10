import { Inject, Injectable, Logger } from "@nestjs/common";
import { and, desc, eq, inArray } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";

/**
 * Suppression list — addresses/domains we must never email. Checked on the send
 * path (hard block) and populated automatically on unsubscribe/bounce + manually.
 */
@Injectable()
export class SuppressionService {
  private readonly logger = new Logger(SuppressionService.name);

  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  /** True if this email (raw OR +tag-stripped) OR any of its parent domains is suppressed. */
  async isSuppressed(orgId: string, email: string | null | undefined): Promise<boolean> {
    if (!email) return false;
    const keys = suppressionKeys(email);
    if (keys.length === 0) return false;
    const rows = await this.db
      .select({ value: schema.suppressions.value })
      .from(schema.suppressions)
      .where(and(eq(schema.suppressions.organizationId, orgId), inArray(schema.suppressions.value, keys)))
      .limit(1);
    return rows.length > 0;
  }

  /** Add a suppression (idempotent). kind is derived authoritatively from the value. */
  async add(orgId: string, value: string, _kind?: "email" | "domain", reason?: string) {
    const v = canonicalize(value);
    if (!v || v.length > 254) return { ok: false, error: "invalid value" };
    const kind: "email" | "domain" = v.includes("@") ? "email" : "domain";
    if (kind === "email" ? !isEmail(v) : !isDomain(v)) return { ok: false, error: "not a valid email or domain" };
    await this.db
      .insert(schema.suppressions)
      .values({ organizationId: orgId, value: v, kind, reason: reason ?? "manual" })
      .onConflictDoNothing();
    this.logger.log(`Suppressed ${kind} "${v}" (${reason ?? "manual"})`);
    return { ok: true };
  }

  async list(orgId: string) {
    return this.db
      .select()
      .from(schema.suppressions)
      .where(eq(schema.suppressions.organizationId, orgId))
      .orderBy(desc(schema.suppressions.createdAt))
      .limit(1000);
  }

  async remove(orgId: string, id: string) {
    await this.db
      .delete(schema.suppressions)
      .where(and(eq(schema.suppressions.organizationId, orgId), eq(schema.suppressions.id, id)));
    return { ok: true };
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DOMAIN_RE = /^(?=.{1,253}$)([a-z0-9](-?[a-z0-9])*\.)+[a-z]{2,}$/;

function isEmail(v: string): boolean { return EMAIL_RE.test(v); }
function isDomain(v: string): boolean { return DOMAIN_RE.test(v); }

/** Lowercase, trim, and strip a +tag from the local part (sub-addressing canonicalization). */
function canonicalize(value: string): string {
  const v = value.toLowerCase().trim();
  if (!v.includes("@")) return v; // bare domain
  const [local, domain] = v.split("@");
  const base = (local ?? "").split("+")[0];
  return `${base}@${domain ?? ""}`;
}

/** All keys that should match a recipient: raw + canonical email, and every parent domain
 * (john@mail.acme.com → john@mail.acme.com, mail.acme.com, acme.com). Parent domains stop at
 * the 2-label boundary so a suppressed TLD can't over-block. */
function suppressionKeys(email: string): string[] {
  const raw = email.toLowerCase().trim();
  const canon = canonicalize(raw);
  const keys = new Set<string>([raw, canon]);
  const domain = canon.split("@")[1] ?? "";
  if (domain) {
    const labels = domain.split(".").filter(Boolean);
    for (let i = 0; i + 2 <= labels.length; i++) {
      keys.add(labels.slice(i).join("."));
    }
  }
  return Array.from(keys).filter(Boolean);
}
