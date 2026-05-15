"use client";

import { useState } from "react";
import { Check, X, ShieldCheck } from "lucide-react";
import { EmptyState, Pill } from "@/components/ui/primitives";
import type { Approval } from "@/lib/db/types";

const KIND_VARIANT: Record<Approval["kind"], "accent" | "blue" | "amber" | "red" | "muted"> = {
  Pricing: "accent",
  Outreach: "blue",
  Proposal: "muted",
  "Public Claim": "amber",
  Guarantee: "red",
};

export function ApprovalsQueue({ initial }: { initial: Approval[] }) {
  const [queue, setQueue] = useState<Approval[]>(initial);

  const resolve = (id: string) => setQueue((q) => q.filter((a) => a.id !== id));

  return (
    <>
      <div className="row-between" style={{ marginBottom: 14 }}>
        <span className="section-title">Approval queue ({queue.length} pending)</span>
        {queue.length > 0 && (
          <span className="card-sub">Each item is held until you approve or decline.</span>
        )}
      </div>

      <div className="card">
        <div className="card-body" style={{ paddingTop: 4, paddingBottom: 4 }}>
          {queue.length === 0 ? (
            <EmptyState icon={<ShieldCheck />} label="Inbox zero — nothing is waiting on your sign-off." />
          ) : (
            queue.map((a) => (
              <div className="lrow" key={a.id}>
                <span className="dot dot-review dot-pulse" style={{ marginTop: 4 }} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="row gap-8" style={{ marginBottom: 3 }}>
                    <Pill variant={KIND_VARIANT[a.kind]}>{a.kind}</Pill>
                    <span className="lrow-title">{a.title}</span>
                  </div>
                  <div className="lrow-sub" style={{ marginTop: 0 }}>{a.detail}</div>
                  <div className="lrow-sub" style={{ marginTop: 4 }}>
                    Requested by <span className="mono">{a.requestedBy}</span> · {a.requestedAt}
                  </div>
                </div>
                <div className="lrow-actions">
                  <button className="btn btn-accent btn-sm" onClick={() => resolve(a.id)}>
                    <Check size={13} /> Approve
                  </button>
                  <button className="btn btn-danger btn-sm" onClick={() => resolve(a.id)}>
                    <X size={13} /> Decline
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}
