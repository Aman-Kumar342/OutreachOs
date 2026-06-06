import {
  pgTable,
  uuid,
  text,
  jsonb,
  primaryKey,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { citext, timestamps, softDelete } from "./_columns";
import { orgRole } from "./enums";

/** App-level user profile. id mirrors auth.users.id from Supabase Auth. */
export const users = pgTable("users", {
  id: uuid("id").primaryKey(),
  email: citext("email").notNull(),
  fullName: text("full_name"),
  avatarUrl: text("avatar_url"),
  ...timestamps,
}, (t) => ({
  emailUq: uniqueIndex("uq_users_email").on(t.email),
}));

export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  slug: citext("slug").notNull(),
  plan: text("plan").notNull().default("starter"),
  /** UI theme defaults, brand voice, feature flags. */
  settings: jsonb("settings").notNull().default(sql`'{}'::jsonb`),
  /** { apify_cents:number, claude_cents:number, deepseek_cents:number } per month. */
  budgetCaps: jsonb("budget_caps").notNull().default(sql`'{}'::jsonb`),
  ...timestamps,
  ...softDelete,
}, (t) => ({
  slugUq: uniqueIndex("uq_organizations_slug").on(t.slug),
}));

export const organizationMembers = pgTable("organization_members", {
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  role: orgRole("role").notNull().default("member"),
  createdAt: timestamps.createdAt,
}, (t) => ({
  pk: primaryKey({ columns: [t.organizationId, t.userId] }),
  userIdx: index("idx_org_members_user").on(t.userId),
}));
