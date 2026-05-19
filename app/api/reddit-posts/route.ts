import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// Per-subreddit post fetch so the /reddit explorer does not ship all posts
// into the initial client payload. One subreddit at a time.
export async function GET(req: Request) {
  const sub = new URL(req.url).searchParams.get("sub");
  if (!sub) return NextResponse.json({ error: "sub required" }, { status: 400 });
  const data = await db.getRedditPosts();
  const found = data.subreddits.find((c) => c.subreddit.toLowerCase() === sub.toLowerCase());
  if (!found) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(found);
}
