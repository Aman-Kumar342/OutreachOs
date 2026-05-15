import { Layers, Gauge, ArchiveX, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { PageHeader, StatCard } from "@/components/ui/primitives";
import { OfferLadder } from "./OfferLadder";

export default async function OffersPage() {
  const offers = await db.getOffers();

  const ladder = [...offers].sort((a, b) => a.tier - b.tier);

  const activeOffers = offers.filter((o) => o.lifecycle !== "retire").length;
  const topCompound = offers.reduce((max, o) => Math.max(max, o.scores.compound), 0);
  const topOffer = offers.find((o) => o.scores.compound === topCompound);
  const toRetire = offers.filter((o) => o.lifecycle === "retire").length;

  return (
    <div className="page">
      <PageHeader
        title="Offers"
        desc="The offer ladder, scored and lifecycle-managed."
        actions={<>
          <button className="btn btn-ghost btn-sm">Export</button>
          <button className="btn btn-accent btn-sm"><Plus size={14} /> New offer</button>
        </>}
      />

      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <StatCard
          label="Active offers"
          value={String(activeOffers)}
          meta={`${offers.length} in ladder`}
          icon={<Layers size={15} />}
          accent
        />
        <StatCard
          label="Top compound score"
          value={String(topCompound)}
          meta={topOffer?.name}
          icon={<Gauge size={15} />}
          delta={{ value: "best", direction: "up" }}
        />
        <StatCard
          label="Offers to retire"
          value={String(toRetire)}
          meta={toRetire > 0 ? "Margin or saturation pressure" : "Ladder healthy"}
          icon={<ArchiveX size={15} />}
          delta={toRetire > 0 ? { value: "review", direction: "down" } : undefined}
        />
      </div>

      <OfferLadder offers={ladder} />
    </div>
  );
}
