"use client";
import * as React from "react";
import { apiFetch } from "@/lib/api";

interface Profile {
  services: string[];
  idealClient: string;
  tierDefinitions: { A?: string; B?: string; C?: string; D?: string };
  industries: string[];
  geographies: string[];
  dealSize: string;
  positioning: string;
  caseStudies: string;
  notes: string;
}

const SERVICE_OPTIONS = [
  "AI chatbots & assistants",
  "Booking & scheduling automation",
  "Lead capture & CRM automation",
  "Websites + AI bundles",
  "Follow-up / email automation",
  "Custom AI workflows",
];

// Pre-filled defaults from onboarding answers.
const SEED: Profile = {
  services: ["AI chatbots & assistants", "Booking & scheduling automation", "Lead capture & CRM automation", "Websites + AI bundles"],
  idealClient: "Big firms, Fortune companies, D2C brands, and companies doing $50M+ revenue (Tier A). Smaller companies in lower tiers.",
  tierDefinitions: {
    A: "Fortune / enterprise / D2C brands / $50M+ revenue",
    B: "Mid-market companies ($5M–$50M)",
    C: "Small businesses & growing brands",
    D: "Local businesses without a strong digital presence",
  },
  industries: ["D2C / e-commerce", "SaaS", "Professional services"],
  geographies: ["US", "UK", "CA", "AU"],
  dealSize: "$5,000+/mo",
  positioning: "",
  caseStudies: "",
  notes: "",
};

export function BusinessProfileForm() {
  const [profile, setProfile] = React.useState<Profile>(SEED);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);

  React.useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch("/api/v1/business-profile");
        const body = await res.json();
        // If the org already has a saved profile with content, use it; else keep seed.
        if (body.data && (body.data.idealClient || body.data.services?.length)) {
          setProfile({ ...SEED, ...body.data });
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  function toggleService(s: string) {
    setProfile((p) => ({
      ...p,
      services: p.services.includes(s) ? p.services.filter((x) => x !== s) : [...p.services, s],
    }));
  }

  function set<K extends keyof Profile>(k: K, v: Profile[K]) {
    setProfile((p) => ({ ...p, [k]: v }));
    setSaved(false);
  }

  async function handleSave() {
    setSaving(true);
    setSaved(false);
    try {
      await apiFetch("/api/v1/business-profile", { method: "PUT", body: JSON.stringify(profile) });
      setSaved(true);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="py-8 text-center text-sm text-muted-foreground">Loading…</div>;

  const input = "mt-1 block w-full rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring";
  const label = "text-xs font-medium uppercase tracking-wider text-muted-foreground";

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-border bg-card p-5">
        <div className={label}>What you sell</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {SERVICE_OPTIONS.map((s) => (
            <button key={s} type="button" onClick={() => toggleService(s)}
              className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${profile.services.includes(s) ? "border-foreground/40 bg-foreground/10" : "border-border text-muted-foreground hover:border-foreground/30"}`}>
              {s}
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-5 space-y-4">
        <label className="block">
          <span className={label}>Ideal client — who you want to land</span>
          <textarea rows={3} value={profile.idealClient} onChange={(e) => set("idealClient", e.target.value)}
            placeholder="e.g. D2C brands doing $50M+ revenue who lack AI customer support" className={input} />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className={label}>Target industries (comma-separated)</span>
            <input value={profile.industries.join(", ")} onChange={(e) => set("industries", e.target.value.split(",").map((s) => s.trim()).filter(Boolean))} className={input} />
          </label>
          <label className="block">
            <span className={label}>Target markets (comma-separated)</span>
            <input value={profile.geographies.join(", ")} onChange={(e) => set("geographies", e.target.value.split(",").map((s) => s.trim()).filter(Boolean))} className={input} />
          </label>
        </div>

        <label className="block">
          <span className={label}>Typical deal size</span>
          <input value={profile.dealSize} onChange={(e) => set("dealSize", e.target.value)} className={input} />
        </label>
      </section>

      <section className="rounded-xl border border-border bg-card p-5 space-y-3">
        <div className={label}>Your tier definitions (how YOU rank prospects)</div>
        {(["A", "B", "C", "D"] as const).map((t) => (
          <label key={t} className="flex items-center gap-3">
            <span className="w-12 shrink-0 text-sm font-medium">Tier {t}</span>
            <input value={profile.tierDefinitions[t] ?? ""} onChange={(e) => set("tierDefinitions", { ...profile.tierDefinitions, [t]: e.target.value })}
              className="flex-1 rounded-md border border-border bg-background px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-ring" />
          </label>
        ))}
      </section>

      <section className="rounded-xl border border-border bg-card p-5 space-y-4">
        <label className="block">
          <span className={label}>Positioning — what makes you different</span>
          <textarea rows={2} value={profile.positioning} onChange={(e) => set("positioning", e.target.value)}
            placeholder="e.g. We specialise in AI support that cuts D2C response time by 80%" className={input} />
        </label>
        <label className="block">
          <span className={label}>Case studies / proof (used in outreach)</span>
          <textarea rows={3} value={profile.caseStudies} onChange={(e) => set("caseStudies", e.target.value)}
            placeholder="e.g. Helped BrandX automate 90% of support tickets, saving $200k/yr" className={input} />
        </label>
      </section>

      <div className="flex items-center gap-3">
        <button onClick={handleSave} disabled={saving}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50">
          {saving ? "Saving…" : "Save business profile"}
        </button>
        {saved && <span className="text-sm text-emerald-400">Saved — discovery & scoring now use this</span>}
      </div>
    </div>
  );
}
