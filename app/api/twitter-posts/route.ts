import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// Per-creator tweet fetch so the /twitter explorer does not ship all tweets
// into the initial client payload. One creator at a time.
export async function GET(req: Request) {
  const handle = new URL(req.url).searchParams.get("handle");
  if (!handle) return NextResponse.json({ error: "handle required" }, { status: 400 });
  const data = await db.getTwitterPosts();
  const creator = data.creators.find((c) => c.handle.toLowerCase() === handle.toLowerCase());
  if (!creator) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(creator);
}
