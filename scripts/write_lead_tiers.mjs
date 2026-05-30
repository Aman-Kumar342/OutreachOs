// Write/update lead-gen qualifier output into state/lead-tiers.json + Supabase app_state.
// Written by the Claude Code multi-agent qualifier (.claude/workflows/leadgen-qualify.js)
// after it tiers a niche's candidates.
//
//   node --env-file=.env.local scripts/write_lead_tiers.mjs '<json>'
//
// <json> = { niche?, entries: [ { candidateId, name, tier:'A'|'B'|'C', composite, fit,
//            intent, budget, corroboration, fitReasons?, intentReasons?, missingHardProof?,
//            gapToPromote?, sources?, atlasLeadId?, status? }, ... ] }
// or just an array of entries (niche left unchanged).
//
// Merges by candidateId. An entry's tier is authoritative: re-running moves a candidate
// between tiers (it is removed from any other tier it was in). Idempotent.

import fs from "node:fs";
import path from "node:path";
import { pushState } from "./lib/week.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const FILE = path.join(ROOT, "state", "lead-tiers.json");
const TIERS = ["A", "B", "C"];
const STATUS_BY_TIER = { A: "active", B: "review", C: "archived" };

const arg = process.argv[2];
if (!arg) {
  console.error("usage: write_lead_tiers.mjs '<{niche?,entries:[...]} | entries[]>'");
  process.exit(1);
}

let incoming;
try {
  incoming = JSON.parse(arg);
} catch (e) {
  console.error("invalid JSON:", e.message);
  process.exit(1);
}
const entries = Array.isArray(incoming) ? incoming : (incoming.entries ?? []);
const niche = Array.isArray(incoming) ? undefined : incoming.niche;

const current = fs.existsSync(FILE)
  ? JSON.parse(fs.readFileSync(FILE, "utf8"))
  : { generatedAt: new Date().toISOString().slice(0, 10), niche: null, tiers: { A: {}, B: {}, C: {} } };
for (const t of TIERS) current.tiers[t] ??= {};

const now = new Date().toISOString();
let written = 0;
for (const e of entries) {
  if (!e.candidateId) { console.warn("skipping entry with no candidateId"); continue; }
  const tier = TIERS.includes(e.tier) ? e.tier : "C";
  // Pull any prior record of this candidate (from any tier) to preserve createdAt, then
  // remove it from every tier so the candidate lives in exactly one tier.
  let prior;
  for (const t of TIERS) {
    if (current.tiers[t][e.candidateId]) { prior = current.tiers[t][e.candidateId]; delete current.tiers[t][e.candidateId]; }
  }
  const merged = {
    ...prior,
    ...e,
    tier,
    status: e.status ?? STATUS_BY_TIER[tier],
    createdAt: prior?.createdAt ?? now,
    updatedAt: now,
  };
  // Don't let a sparse re-tag (e.g. a triage-reject C with composite 0 / no reasons) ZERO OUT a
  // prior rich A/B judgment — preserve prior numeric scores + reasons when the incoming lacks them.
  if (prior) {
    for (const k of ["composite", "fit", "intent"]) {
      if ((e[k] === undefined || e[k] === 0) && typeof prior[k] === "number" && prior[k] > 0) merged[k] = prior[k];
    }
    for (const k of ["fitReasons", "intentReasons"]) {
      if ((!Array.isArray(e[k]) || e[k].length === 0) && Array.isArray(prior[k]) && prior[k].length) merged[k] = prior[k];
    }
    for (const k of ["gapToPromote", "budget", "missingHardProof", "disqualifierReason", "meta"]) {
      if (e[k] === undefined && prior[k] !== undefined) merged[k] = prior[k];
    }
  }
  current.tiers[tier][e.candidateId] = merged;
  written++;
}
if (niche !== undefined) current.niche = niche;
current.generatedAt = now.slice(0, 10);

fs.writeFileSync(FILE, JSON.stringify(current, null, 2));
const counts = TIERS.map((t) => `${t}=${Object.keys(current.tiers[t]).length}`).join(" ");
console.log(`wrote ${written} entr(ies); store now ${counts}`);
await pushState("lead-tiers", current);
