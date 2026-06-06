import type { Tier } from "@atlas/core";

/**
 * Typed job payloads. Every job has organizationId (for RLS defense-in-depth)
 * and an optional tier (for queue prioritization). Handlers destructure these
 * exact shapes — never accept `any`.
 */

interface JobBase {
  organizationId: string;
  tier?: Tier;
  idempotencyKey?: string;
}

export interface DiscoverJob extends JobBase {
  kind: "discover";
  savedSearchId?: string;
  tiers: Tier[];
  countries: string[];
  aiGaps: string[];
  minScore: number;
  query?: string;
}

export interface ProcessDatasetJob extends JobBase {
  kind: "process_dataset";
  apifyRunId: string;
  apifyRunRowId: string;
  datasetRowId: string;
  apifyDatasetId: string;
  sourceType: string;
}

export interface ClassifyJob extends JobBase {
  kind: "classify";
  companyId: string;
}

export interface ScoreJob extends JobBase {
  kind: "score";
  leadId: string;
  dimensions?: {
    icp: number;
    opportunity: number;
    budget: number;
    aiReadiness: number;
    automationPotential: number;
  };
}

export interface AuditJob extends JobBase {
  kind: "audit";
  leadId: string;
}

export interface OpportunityJob extends JobBase {
  kind: "detect_opportunities";
  leadId: string;
}

export interface OutreachJob extends JobBase {
  kind: "generate_outreach";
  leadId: string;
  channel?: string;
}

export interface ReportJob extends JobBase {
  kind: "report";
  reportKind: string;
}

export type AtlasJob =
  | DiscoverJob
  | ProcessDatasetJob
  | ClassifyJob
  | ScoreJob
  | AuditJob
  | OpportunityJob
  | OutreachJob
  | ReportJob;
