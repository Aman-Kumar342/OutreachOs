"use client";
import * as React from "react";
import Link from "next/link";
import type { Tier } from "@atlas/core";
import { TierBadge } from "@atlas/ui";
import { apiFetch } from "@/lib/api";

interface DashboardData {
  newLeadsByTier: Record<string, number>;
  highIntentCount: number;
  aiOpportunitiesCount: number;
  pipelineByTier: Record<string, { count: number; revenueCents: number }>;
  emailsSent: number;
  emailReplies: number;
  meetingsBooked: number;
  activeCampaigns: Array<{ id: string; name: string; cadence: string; nextRunAt: string | null }>;
  recentActivity: Array<{ verb: string; meta: Record<string, unknown>; created_at: string; actor_type: string }>;
}

export function DashboardWidgets() {
  const [data, setData] = React.useState<DashboardData | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch("/api/v1/dashboard");
        const body = await res.json();
        setData(body.data);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <div className="py-20 text-center text-sm text-muted-foreground">Loading dashboard...</div>;
  if (!data) return <div className="py-20 text-center text-sm text-muted-foreground">Failed to load dashboard.</div>;

  const totalLeads = Object.values(data.newLeadsByTier).reduce((s, n) => s + n, 0);

  return (
    <div className="space-y-6">
      {/* Top KPI row */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {(["A", "B", "C", "D"] as const).map((t) => (
          <div key={t} className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <TierBadge tier={t} />
              <span className="text-xs text-muted-foreground">new leads</span>
            </div>
            <div className="mt-3 text-3xl font-semibold tabular-nums">
              {data.newLeadsByTier[t] ?? 0}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">last 7 days</div>
          </div>
        ))}
      </section>

      {/* Second row: high-intent, AI opps, emails, meetings */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="High-Intent Leads" value={data.highIntentCount} sub="score ≥ 80" />
        <StatCard label="AI Opportunities" value={data.aiOpportunitiesCount} sub="leads with detected gaps" />
        <StatCard label="Emails Sent / Replies" value={`${data.emailsSent} / ${data.emailReplies}`} sub="last 7 days" />
        <StatCard label="Meetings Booked" value={data.meetingsBooked} sub="last 7 days" />
      </section>

      {/* Pipeline revenue by tier */}
      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium">Revenue Pipeline by Tier</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          {(["A", "B", "C", "D"] as const).map((t) => {
            const p = data.pipelineByTier[t];
            const rev = p?.revenueCents ?? 0;
            return (
              <div key={t}>
                <div className="flex items-center gap-2">
                  <TierBadge tier={t} />
                  <span className="text-lg font-semibold tabular-nums">
                    ${(rev / 100).toLocaleString()}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground">
                  {p?.count ?? 0} leads
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Active campaigns */}
        <section className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-medium">Active Campaigns</h2>
            <Link href="/campaigns" className="text-xs text-muted-foreground hover:underline">View all</Link>
          </div>
          {data.activeCampaigns.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              No active campaigns. <Link href="/campaigns" className="underline">Create one</Link>.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {data.activeCampaigns.map((c) => (
                <li key={c.id} className="flex items-center justify-between text-sm">
                  <span className="font-medium">{c.name}</span>
                  <span className="text-xs text-muted-foreground capitalize">
                    {c.cadence}
                    {c.nextRunAt && ` · next ${new Date(c.nextRunAt).toLocaleDateString()}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent activity */}
        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="text-sm font-medium">Recent Activity</h2>
          {data.recentActivity.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">No activity yet.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {data.recentActivity.slice(0, 8).map((a, i) => (
                <li key={i} className="flex items-start gap-2 text-sm">
                  <div className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground/40" />
                  <div>
                    <span>{a.verb?.replace(/_/g, " ")}</span>
                    <span className="ml-1 text-xs text-muted-foreground">
                      {new Date(a.created_at).toLocaleTimeString()}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Get started (shown when empty) */}
      {totalLeads === 0 && (
        <section className="rounded-xl border border-border bg-card p-6">
          <h2 className="text-sm font-medium">Get started</h2>
          <ol className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li>1. Connect Apify, Claude/Bedrock, and DeepSeek in <Link href="/settings" className="underline">Settings Connectors</Link>.</li>
            <li>2. Run your first <Link href="/discover" className="underline">Discovery</Link> across one or more tiers.</li>
            <li>3. Review audits and outreach in the lead detail page.</li>
          </ol>
        </section>
      )}
    </div>
  );
}

function StatCard({ label, value, sub }: { label: string; value: string | number; sub: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-2 text-2xl font-semibold tabular-nums">{value}</div>
      <div className="mt-1 text-xs text-muted-foreground">{sub}</div>
    </div>
  );
}
