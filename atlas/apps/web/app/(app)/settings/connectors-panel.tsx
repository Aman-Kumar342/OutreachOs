"use client";
import * as React from "react";
import { apiFetch } from "@/lib/api";

interface Connector {
  id: string;
  label: string;
  description: string;
  connected: boolean;
  isActive: boolean;
  connectedAt: string | null;
}

export function ConnectorsPanel() {
  const [connectors, setConnectors] = React.useState<Connector[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [connecting, setConnecting] = React.useState<string | null>(null);
  const [secretInput, setSecretInput] = React.useState("");
  const [testResult, setTestResult] = React.useState<Record<string, { ok: boolean; error?: string }>>({});
  const [banner, setBanner] = React.useState<{ ok: boolean; text: string } | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await apiFetch("/api/v1/connectors");
      const body = await res.json();
      setConnectors(body.data ?? []);
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => {
    // Surface the Gmail OAuth redirect result, then clean the URL.
    const p = new URLSearchParams(window.location.search);
    const g = p.get("gmail");
    if (g === "connected") setBanner({ ok: true, text: "Gmail connected — outreach can now send." });
    else if (g === "error") setBanner({ ok: false, text: `Gmail connection failed: ${p.get("reason") ?? "unknown"}` });
    if (g) window.history.replaceState({}, "", window.location.pathname);
    load();
  }, []);

  // Launch the Google consent flow for Gmail.
  async function connectGmail() {
    const res = await apiFetch("/api/v1/connectors/gmail/oauth/start");
    const body = await res.json();
    if (body.data?.url) window.location.href = body.data.url;
  }

  async function save(connectorId: string) {
    if (!secretInput.trim()) return;
    await apiFetch(`/api/v1/connectors/${connectorId}`, {
      method: "POST",
      body: JSON.stringify({ secret: secretInput.trim() }),
    });
    setSecretInput("");
    setConnecting(null);
    await load();
  }

  async function test(connectorId: string) {
    const res = await apiFetch(`/api/v1/connectors/${connectorId}/test`, { method: "POST" });
    const body = await res.json();
    setTestResult((prev) => ({ ...prev, [connectorId]: body }));
  }

  async function disconnect(connectorId: string) {
    await apiFetch(`/api/v1/connectors/${connectorId}`, { method: "DELETE" });
    setTestResult((prev) => { const n = { ...prev }; delete n[connectorId]; return n; });
    await load();
  }

  if (loading) return <div className="py-8 text-center text-sm text-muted-foreground">Loading connectors...</div>;

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium">Connectors</h2>
      {banner && (
        <div className={`rounded-md border px-3 py-2 text-xs ${banner.ok ? "border-emerald-500/30 bg-emerald-500/[0.06] text-emerald-300" : "border-rose-500/30 bg-rose-500/[0.06] text-rose-300"}`}>
          {banner.text}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {connectors.map((c) => (
          <div key={c.id} className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium">{c.label}</h3>
              <span className={`h-2 w-2 rounded-full ${c.connected && c.isActive ? "bg-emerald-500" : "bg-muted-foreground/30"}`} />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{c.description}</p>

            {c.connected ? (
              <div className="mt-3 space-y-2">
                <div className="flex gap-2">
                  <button onClick={() => test(c.id)} className="rounded border border-border px-2 py-1 text-xs hover:bg-muted">
                    Test
                  </button>
                  <button onClick={() => disconnect(c.id)} className="rounded border border-rose-500/30 px-2 py-1 text-xs text-rose-400 hover:bg-rose-500/10">
                    Disconnect
                  </button>
                </div>
                {testResult[c.id] && (
                  <div className={`text-xs ${testResult[c.id].ok ? "text-emerald-400" : "text-rose-400"}`}>
                    {testResult[c.id].ok ? "Connection healthy" : testResult[c.id].error}
                  </div>
                )}
                {c.connectedAt && (
                  <div className="text-[10px] text-muted-foreground">
                    Connected {new Date(c.connectedAt).toLocaleDateString()}
                  </div>
                )}
              </div>
            ) : connecting === c.id ? (
              <div className="mt-3 space-y-2">
                <input
                  type="password"
                  value={secretInput}
                  onChange={(e) => setSecretInput(e.target.value)}
                  placeholder="Paste API key..."
                  className="block w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-ring"
                />
                <div className="flex gap-2">
                  <button onClick={() => save(c.id)} className="rounded bg-primary px-2 py-1 text-xs font-medium text-primary-foreground hover:opacity-90">
                    Save
                  </button>
                  <button onClick={() => { setConnecting(null); setSecretInput(""); }} className="rounded border border-border px-2 py-1 text-xs hover:bg-muted">
                    Cancel
                  </button>
                </div>
              </div>
            ) : c.id === "gmail" ? (
              <button
                onClick={connectGmail}
                className="mt-3 rounded border border-border px-3 py-1.5 text-xs hover:bg-muted"
              >
                Connect with Google
              </button>
            ) : (
              <button
                onClick={() => setConnecting(c.id)}
                className="mt-3 rounded border border-border px-3 py-1.5 text-xs hover:bg-muted"
              >
                Connect
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
