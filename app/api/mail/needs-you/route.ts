import { NextResponse } from "next/server";
import { getNeedsYouCount } from "@/lib/atlas/mail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Lightweight count for the Mail nav badge (positive replies + handoffs + bounces).
export async function GET() {
  const count = await getNeedsYouCount();
  return NextResponse.json({ count });
}
