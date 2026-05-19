import { NextResponse } from "next/server";
import { getLeadDetail } from "@/lib/atlas/mail";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Full lead context for the drawer: lead + emails + activities + offer.
export async function GET(_req: Request, { params }: { params: { leadId: string } }) {
  const detail = await getLeadDetail(params.leadId);
  const offers = (await db.getLeadOffers()).offers ?? {};
  const norm = (id: string) => (id.startsWith("atlas-") ? id.slice("atlas-".length) : id);
  const offer = offers[detail.leadId] ?? offers[`atlas-${detail.leadId}`] ?? offers[norm(detail.leadId)] ?? null;
  return NextResponse.json({ detail, offer });
}
