// Type declarations for the plain-JS sync module (shared by CLI + API route).
import type { Lead } from "@/lib/db/types";

export function mapAtlasLead(lead: any, company: any, contact: any): Lead;
export function fetchAtlasLeads(admin: any, orgId: string | null): Promise<Lead[]>;
export function runAtlasSync(opts?: {
  url?: string;
  serviceKey?: string;
  orgId?: string | null;
}): Promise<{ count: number; leads: Lead[] }>;
