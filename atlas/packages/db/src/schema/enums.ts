import { pgEnum } from "drizzle-orm/pg-core";

export const tier = pgEnum("tier", ["A", "B", "C", "D"]);
export type Tier = (typeof tier.enumValues)[number];

export const orgRole = pgEnum("org_role", ["owner", "admin", "member", "viewer"]);
export type OrgRole = (typeof orgRole.enumValues)[number];

export const pipelineStage = pgEnum("pipeline_stage", [
  "lead_found",
  "qualified",
  "contacted",
  "interested",
  "meeting_booked",
  "proposal_sent",
  "won",
  "lost",
]);
export type PipelineStage = (typeof pipelineStage.enumValues)[number];

export const leadStatus = pgEnum("lead_status", [
  "active",
  "snoozed",
  "archived",
  "suppressed",
]);
export type LeadStatus = (typeof leadStatus.enumValues)[number];

export const dataSource = pgEnum("data_source", [
  "google_maps",
  "apollo",
  "linkedin",
  "crunchbase",
  "directory",
  "twitter",
  "instagram",
  "youtube",
  "product_hunt",
  "newsletter",
  "course_platform",
  "facebook",
  "manual",
  "import",
  // Lead-gen scout sources (candidates qualified by the Claude Code multi-agent qualifier).
  "github",
  "hackernews",
  "reddit",
  "wellfound",
  "ats",
]);
export type DataSource = (typeof dataSource.enumValues)[number];

export const agentKind = pgEnum("agent_kind", [
  "market_research",
  "icp",
  "lead_discovery",
  "social_intel",
  "website_analysis",
  "competitor_intel",
  "ai_opportunity",
  "outreach",
  "newsletter",
]);
export type AgentKind = (typeof agentKind.enumValues)[number];

export const runStatus = pgEnum("run_status", [
  "queued",
  "running",
  "succeeded",
  "failed",
  "partial",
  "canceled",
]);
export type RunStatus = (typeof runStatus.enumValues)[number];

export const reportKind = pgEnum("report_kind", [
  "daily",
  "weekly",
  "opportunity",
  "competitor",
  "market_gap",
  "swot",
  "industry",
]);
export type ReportKind = (typeof reportKind.enumValues)[number];

export const outreachChannel = pgEnum("outreach_channel", [
  "email",
  "linkedin",
  "twitter",
  "instagram",
  "loom",
  "proposal",
]);
export type OutreachChannel = (typeof outreachChannel.enumValues)[number];

export const scheduleCadence = pgEnum("schedule_cadence", [
  "manual",
  "daily",
  "weekly",
]);
export type ScheduleCadence = (typeof scheduleCadence.enumValues)[number];

export const connectorKind = pgEnum("connector_kind", [
  "apify",
  "apollo",
  "gmail",
  "google_sheets",
  "google_docs",
  "google_drive",
  "claude",
  "deepseek",
  "bedrock",
  "nvidia",
  "supabase",
  "linkedin",
  "hunter",
  "prospeo",
  "smartlead",
]);
export type ConnectorKind = (typeof connectorKind.enumValues)[number];
