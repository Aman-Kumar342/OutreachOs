"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";
import { PageHeader, Card } from "@/components/ui/primitives";

export default function MailError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="page fade-up">
      <PageHeader title="Mail Studio" desc="Something went wrong loading the mail dashboard." />
      <Card>
        <div className="card-body" style={{ padding: "32px 20px" }}>
          <div className="row gap-8" style={{ alignItems: "flex-start", marginBottom: 12 }}>
            <AlertTriangle size={18} style={{ color: "var(--red)", marginTop: 2, flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div className="fw-600 fs-14">Couldn&apos;t load mail data</div>
              <div className="fs-12 text-muted" style={{ marginTop: 4, wordBreak: "break-word" }}>
                {error.message || "Unknown error"}
              </div>
              {error.digest && (
                <div className="fs-11 mono text-muted" style={{ marginTop: 4 }}>digest: {error.digest}</div>
              )}
            </div>
          </div>
          <div className="fs-12 text-muted" style={{ marginBottom: 12 }}>
            Most common causes: Atlas is offline, Supabase env vars are missing, or the bridge org id is wrong.
            The mail dashboard reads from Atlas&apos;s shared Supabase; both apps must point at the same project.
          </div>
          <button className="btn btn-accent btn-sm" onClick={reset}>
            <RefreshCw size={13} /> Retry
          </button>
        </div>
      </Card>
    </div>
  );
}
