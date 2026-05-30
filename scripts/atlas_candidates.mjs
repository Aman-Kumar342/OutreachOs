// CLI: dump the raw scout candidates Atlas wrote to app_state['lead-candidates']
// for the Claude Code qualifier to read. Writes them to a known path the
// orchestrator passes into the leadgen-qualify workflow, and prints a summary.
//
//   node --env-file=.env.local scripts/atlas_candidates.mjs
//
// Output file: state/lead-candidates.json (gitignored runtime artifact).

import fs from "node:fs";
import path from "node:path";
import { readCandidates } from "../lib/atlas/sync.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "state", "lead-candidates.json");

try {
  const doc = await readCandidates();
  fs.writeFileSync(OUT, JSON.stringify(doc, null, 2));

  const bySource = {};
  for (const c of doc.candidates) {
    for (const s of c.rawSignals ?? []) bySource[s.source] = (bySource[s.source] ?? 0) + 1;
  }
  const withDomain = doc.candidates.filter((c) => c.domain).length;
  const multiSignal = doc.candidates.filter((c) => (c.rawSignals ?? []).length > 1).length;

  console.log(`[candidates] niche: ${doc.niche ?? "(none)"} · generated: ${doc.generatedAt ?? "(never)"}`);
  console.log(`[candidates] ${doc.candidates.length} candidates (${withDomain} with a domain, ${multiSignal} multi-signal)`);
  console.log(`[candidates] signals by source: ${JSON.stringify(bySource)}`);
  console.log(`[candidates] written to ${path.relative(ROOT, OUT)} — read this into the leadgen-qualify workflow`);
  process.exit(0);
} catch (e) {
  console.error(`[candidates] failed: ${e.message}`);
  process.exit(1);
}
