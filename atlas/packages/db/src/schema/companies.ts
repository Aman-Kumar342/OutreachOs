import {
  pgTable,
  uuid,
  text,
  boolean,
  integer,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { citext, timestamps, softDelete } from "./_columns";
import { tier, dataSource } from "./enums";
import { organizations } from "./identity";

export const companies = pgTable("companies", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  tier: tier("tier").notNull(),
  name: text("name").notNull(),
  domain: citext("domain"),
  websiteUrl: text("website_url"),
  hasWebsite: boolean("has_website").notNull().default(true),
  industry: text("industry"),
  description: text("description"),
  employeeCount: integer("employee_count"),
  employeeRange: text("employee_range"),
  country: text("country"),
  region: text("region"),
  city: text("city"),
  address: text("address"),
  /** { lat, lng, place_id } */
  geo: jsonb("geo"),
  phone: text("phone"),
  /** { linkedin, twitter, instagram, facebook, youtube } */
  socials: jsonb("socials").notNull().default(sql`'{}'::jsonb`),
  primarySource: dataSource("primary_source").notNull(),
  /** Array of { actorId, runId, datasetId, itemIndex } */
  sourceRefs: jsonb("source_refs").notNull().default(sql`'[]'::jsonb`),
  /** Normalized name+geo or domain â€” used for dedup. */
  dedupKey: text("dedup_key"),
  /** Last raw payload, for debug/provenance. */
  raw: jsonb("raw").notNull().default(sql`'{}'::jsonb`),
  ...timestamps,
  ...softDelete,
}, (t) => ({
  domainUq: uniqueIndex("uq_companies_org_domain")
    .on(t.organizationId, t.domain)
    .where(sql`${t.domain} is not null`),
  dedupUq: uniqueIndex("uq_companies_org_dedup")
    .on(t.organizationId, t.dedupKey)
    .where(sql`${t.dedupKey} is not null`),
  orgTierIdx: index("idx_companies_org_tier").on(t.organizationId, t.tier),
  orgCountryIdx: index("idx_companies_org_country").on(t.organizationId, t.country),
  nameTrgmIdx: index("idx_companies_name_trgm")
    .using("gin", sql`${t.name} gin_trgm_ops`),
}));

export const contacts = pgTable("contacts", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  companyId: uuid("company_id").references(() => companies.id, { onDelete: "set null" }),
  fullName: text("full_name"),
  firstName: text("first_name"),
  lastName: text("last_name"),
  title: text("title"),
  isDecisionMaker: boolean("is_decision_maker").default(false),
  email: citext("email"),
  /** valid | risky | invalid | unknown */
  emailStatus: text("email_status"),
  phone: text("phone"),
  socials: jsonb("socials").notNull().default(sql`'{}'::jsonb`),
  source: dataSource("source"),
  sourceRefs: jsonb("source_refs").notNull().default(sql`'[]'::jsonb`),
  raw: jsonb("raw").notNull().default(sql`'{}'::jsonb`),
  ...timestamps,
}, (t) => ({
  emailUq: uniqueIndex("uq_contacts_org_email")
    .on(t.organizationId, t.email)
    .where(sql`${t.email} is not null`),
  companyIdx: index("idx_contacts_company").on(t.companyId),
}));
