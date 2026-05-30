// Shared helpers for the weekly content generators (LinkedIn + Twitter).
//
//  - weekStart(): the 7-day window start (today, when the refresh runs).
//  - assignToWeek(drafts): spreads N drafts across Day 1–7 (2 per day), each
//    stamped with day, slot, and a scheduledFor date. Strongest drafts (already
//    sorted by the week's analysis) land earliest.
//  - pushState(key, data): write-through to the Supabase app_state row so the
//    dashboard (which reads Supabase) shows the new drafts immediately.

import { createClient } from "@supabase/supabase-js";
import ws from "ws";

if (typeof globalThis.WebSocket === "undefined") globalThis.WebSocket = ws;

const pad = (n) => String(n).padStart(2, "0");
const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Start of the 7-day window = the day the refresh runs. */
export function weekStart(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/** The 7 dates of the window, Day 1 = start. */
export function weekDays(start = weekStart()) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return isoDate(d);
  });
}

/**
 * Spread drafts across Day 1–7, `perDay` each (default 2 → 14 total).
 * Order in = priority (Day 1 first). Stamps day/slot/scheduledFor.
 */
export function assignToWeek(drafts, { start = weekStart(), perDay = 2 } = {}) {
  const days = weekDays(start);
  return drafts.map((d, i) => {
    const day = Math.floor(i / perDay) + 1; // 1..7
    const slot = (i % perDay) + 1; // 1..perDay
    return { ...d, day, slot, scheduledFor: days[Math.min(day - 1, 6)] };
  });
}

/** Best-effort write-through to Supabase app_state (needs service-role env). */
export async function pushState(key, data) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.warn(`[week] Supabase env missing — wrote local file only for "${key}" (run with --env-file=.env.local to sync)`);
    return;
  }
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await admin.from("app_state").upsert({ key, data }, { onConflict: "key" });
  if (error) console.warn(`[week] supabase upsert "${key}" failed: ${error.message}`);
  else console.log(`[week] synced "${key}" to Supabase`);
}
