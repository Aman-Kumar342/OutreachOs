// Write/update a per-lead offer into state/lead-offers.json + Supabase app_state.
// Used by Claude Code when you ask "generate offers for these leads".
//
//   node --env-file=.env.local scripts/write_lead_offer.mjs '<json>'
//
// <json> is either a single offer object or an array of offer objects, each:
//   { leadId, name, tier?, scope, setup, monthly, proofRef?, pitch, gapSummary?, status? }
//
// Merges by leadId (idempotent — re-running updates the offer in place).

import fs from "node:fs";
import path from "node:path";
import { pushState } from "./lib/week.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const FILE = path.join(ROOT, "state", "lead-offers.json");

const arg = process.argv[2];
if (!arg) {
  console.error("usage: write_lead_offer.mjs '<offer-json | array>'");
  process.exit(1);
}

let incoming;
try {
  incoming = JSON.parse(arg);
} catch (e) {
  console.error("invalid JSON:", e.message);
  process.exit(1);
}
const offers = Array.isArray(incoming) ? incoming : [incoming];

const current = fs.existsSync(FILE)
  ? JSON.parse(fs.readFileSync(FILE, "utf8"))
  : { generatedAt: new Date().toISOString().slice(0, 10), offers: {} };

const now = new Date().toISOString();
let written = 0;
for (const o of offers) {
  if (!o.leadId) { console.warn("skipping offer with no leadId"); continue; }
  const existing = current.offers[o.leadId];
  current.offers[o.leadId] = {
    status: "draft",
    ...existing,
    ...o,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  written++;
}
current.generatedAt = now.slice(0, 10);

fs.writeFileSync(FILE, JSON.stringify(current, null, 2));
console.log(`wrote ${written} offer(s); ${Object.keys(current.offers).length} total in store`);
await pushState("lead-offers", current);
