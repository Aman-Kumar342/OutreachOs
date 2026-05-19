import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// Per-creator post fetch so the /linkedin explorer does not ship all 450
// verbatim posts (742KB) into the initial client payload. One creator at a time.
export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get("slug");
  if (!slug) return NextResponse.json({ error: "slug required" }, { status: 400 });
  const data = await db.getLinkedinPosts();
  const creator = data.creators.find((c) => c.slug === slug);
  if (!creator) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(creator);
}
