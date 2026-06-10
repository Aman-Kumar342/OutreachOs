"use client";
import * as React from "react";
import type { Tier } from "@atlas/core";
import { TierBadge } from "@atlas/ui";
import { apiFetch } from "@/lib/api";

interface Campaign {
  id: string;
  name: string;
  tiers: Tier[];
  countries: string[];
  cadence: string;
  cron: string | null;
  timezone: string;
  isActive: boolean;
  lastRunAt: string | null;
  nextRunAt: string | null;
  query: string | null;
}

export function CampaignsList() {
  const [campaigns, setCampaigns] = React.useState<Campaign[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [showCreate, setShowCreate] = React.useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await apiFetch("/api/v1/campaigns");
      const body = await res.json();
      setCampaigns(body.data ?? []);
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => { load(); }, []);

  async function runNow(id: string) {
    await apiFetch(`/api/v1/campaigns/${id}/run`, { method: "POST" });
    await load();
  }

  async function toggle(id: string, isActive: boolean) {
    await apiFetch(`/api/v1/campaigns/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ isActive: !isActive }),
    });
    await load();
  }

  async function remove(id: string) {
    await apiFetch(`/api/v1/campaigns/${id}`, { method: "DELETE" });
    await load();
  }

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await apiFetch("/api/v1/campaigns", {
      method: "POST",
      body: JSON.stringify({
        name: fd.get("name"),
        tiers: (fd.get("tiers") as string)?.split(",").map((s) => s.trim()).filter(Boolean) ?? ["A"],
        countries: (fd.get("countries") as string)?.split(",").map((s) => s.trim()).filter(Boolean) ?? [],
        query: fd.get("query") || undefined,
        cadence: fd.get("cadence") ?? "manual",
        cron: fd.get("cron") || undefined,
        timezone: fd.get("timezone") || "UTC",
      }),
    });
    setShowCreate(false);
    await load();
  }

  if (loading) return <div className="py-8 text-center text-sm text-muted-foreground">Loading...</div>;

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          {showCreate ? "Cancel" : "New campaign"}
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="grid gap-4 rounded-xl border border-border bg-card p-5 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-muted-foreground">Name</span>
            <input name="name" required placeholder="Dental AU Tier A" className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-muted-foreground">Tiers (comma-separated: A,B,C,D)</span>
            <input name="tiers" required defaultValue="A" className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-muted-foreground">Countries (comma-separated)</span>
            <input name="countries" placeholder="US,AU" className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-muted-foreground">Search query</span>
            <input name="query" placeholder="dental clinic" className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-muted-foreground">Cadence</span>
            <select name="cadence" className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm">
              <option value="manual">Manual</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-muted-foreground">Cron (e.g. 0 7 * * 1)</span>
            <input name="cron" placeholder="0 7 * * 1" className="mt-1 block w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
              Create campaign
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/30 text-xs text-muted-foreground">
              <th className="px-3 py-2 text-left font-medium">Name</th>
              <th className="px-3 py-2 text-left font-medium">Tiers</th>
              <th className="px-3 py-2 text-left font-medium">Countries</th>
              <th className="px-3 py-2 text-left font-medium">Cadence</th>
              <th className="px-3 py-2 text-left font-medium">Last run</th>
              <th className="px-3 py-2 text-left font-medium">Status</th>
              <th className="px-3 py-2 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {campaigns.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3 py-12 text-center text-muted-foreground">
                  No campaigns yet. Create one to schedule recurring discovery.
                </td>
              </tr>
            )}
            {campaigns.map((c) => (
              <tr key={c.id} className="border-b border-border/50 hover:bg-muted/20">
                <td className="px-3 py-2.5 font-medium">{c.name}</td>
                <td className="px-3 py-2.5">
                  <div className="flex gap-1">
                    {c.tiers.map((t: Tier) => <TierBadge key={t} tier={t} />)}
                  </div>
                </td>
                <td className="px-3 py-2.5 text-muted-foreground">{c.countries?.join(", ") || "—"}</td>
                <td className="px-3 py-2.5 text-muted-foreground capitalize">
                  {c.cadence}{c.cron ? ` (${c.cron})` : ""}
                </td>
                <td className="px-3 py-2.5 text-xs text-muted-foreground">
                  {c.lastRunAt ? new Date(c.lastRunAt).toLocaleString() : "Never"}
                </td>
                <td className="px-3 py-2.5">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] ${
                    c.isActive
                      ? "bg-emerald-500/15 text-emerald-400"
                      : "bg-muted text-muted-foreground"
                  }`}>
                    {c.isActive ? "Active" : "Paused"}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-right">
                  <div className="flex justify-end gap-2">
                    <button onClick={() => runNow(c.id)} className="rounded border border-border px-2 py-1 text-xs hover:bg-muted">
                      Run now
                    </button>
                    <button onClick={() => toggle(c.id, c.isActive)} className="rounded border border-border px-2 py-1 text-xs hover:bg-muted">
                      {c.isActive ? "Pause" : "Resume"}
                    </button>
                    <button onClick={() => remove(c.id)} className="rounded border border-rose-500/30 px-2 py-1 text-xs text-rose-400 hover:bg-rose-500/10">
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
