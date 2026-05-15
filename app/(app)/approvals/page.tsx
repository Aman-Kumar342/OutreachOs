import {
  ShieldCheck, DollarSign, Send, FileText, Megaphone, BadgeCheck
} from "lucide-react";
import { db } from "@/lib/db";
import { PageHeader, StatCard } from "@/components/ui/primitives";
import type { Approval } from "@/lib/db/types";
import { ApprovalsQueue } from "./ApprovalsQueue";

const KIND_ICON: Record<Approval["kind"], React.ReactNode> = {
  Pricing: <DollarSign size={15} />,
  Outreach: <Send size={15} />,
  Proposal: <FileText size={15} />,
  "Public Claim": <Megaphone size={15} />,
  Guarantee: <BadgeCheck size={15} />,
};

const KIND_ORDER: Approval["kind"][] = ["Pricing", "Outreach", "Proposal", "Public Claim"];

export default async function ApprovalsPage() {
  const approvals = await db.getApprovals();
  const pending = approvals.filter((a) => a.status === "pending");

  const counts = KIND_ORDER.map((kind) => ({
    kind,
    count: pending.filter((a) => a.kind === kind).length,
  }));

  return (
    <div className="page">
      <PageHeader
        title="Approvals"
        desc="Pricing, outreach, proposals, guarantees and public claims require your sign-off."
        actions={
          <>
            <button className="btn btn-ghost btn-sm">Approval policy</button>
            <button className="btn btn-accent btn-sm">
              <ShieldCheck size={14} /> Approve all
            </button>
          </>
        }
      />

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        {counts.map((c) => (
          <StatCard
            key={c.kind}
            label={c.kind}
            value={String(c.count)}
            meta={c.count === 1 ? "1 item pending" : `${c.count} items pending`}
            icon={KIND_ICON[c.kind]}
            accent={c.kind === "Pricing"}
          />
        ))}
      </div>

      <ApprovalsQueue initial={pending} />
    </div>
  );
}
