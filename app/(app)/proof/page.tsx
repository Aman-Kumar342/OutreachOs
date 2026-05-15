import { Library, BadgeCheck, ShieldAlert } from "lucide-react";
import { db } from "@/lib/db";
import { PageHeader, StatCard } from "@/components/ui/primitives";
import proofLibraryState from "@/state/proof-library.json";
import { ProofGrid } from "./ProofGrid";

export default async function ProofPage() {
  const cases = await db.getProofCases();
  const backfillNote = (proofLibraryState as { backfillNote?: string }).backfillNote ?? "";

  const verified = cases.filter((c) => c.status === "verified").length;
  const needsApproval = cases.filter((c) => c.status === "needs-approval").length;

  return (
    <div className="page">
      <PageHeader
        title="Proof Library"
        desc="Quantified wins, tagged and reusable in offers, outreach and decks."
      />

      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <StatCard
          label="Proof cases"
          value={String(cases.length)}
          meta="Tagged by vertical and tier"
          icon={<Library size={15} />}
        />
        <StatCard
          label="Verified"
          value={String(verified)}
          meta="Numbers confirmed, safe to cite"
          icon={<BadgeCheck size={15} />}
          accent
        />
        <StatCard
          label="Needs approval"
          value={String(needsApproval)}
          meta="Public claims gate before external use"
          icon={<ShieldAlert size={15} />}
          delta={{ value: "review", direction: "flat" }}
        />
      </div>

      <ProofGrid cases={cases} />

      {backfillNote && (
        <p className="text-faint fs-11" style={{ marginTop: 12 }}>
          {backfillNote}
        </p>
      )}
    </div>
  );
}
