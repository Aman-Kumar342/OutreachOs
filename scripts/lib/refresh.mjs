// Shared runner for the weekly content refresh pipeline.
//
// runRefresh() runs scrape -> analyze -> generate for a platform. Each step is
// best-effort: if scraping is unavailable (no Apify token) or a step fails, it
// logs and continues, so generate still produces a fresh 14-draft week from the
// latest analysis on hand. generate always runs last.

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..", "..");

export function hasApifyToken() {
  return fs.existsSync(path.join(ROOT, ".secrets", "apify.token"));
}

function run(scriptRel, args = []) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(ROOT, scriptRel), ...args], {
      cwd: ROOT,
      stdio: "inherit",
      env: process.env, // inherit Supabase env (run parent with --env-file=.env.local)
    });
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${scriptRel} exited ${code}`))));
    child.on("error", reject);
  });
}

async function step(label, scriptRel, args) {
  try {
    console.log(`\n[refresh] ${label} …`);
    await run(scriptRel, args);
    return true;
  } catch (e) {
    console.warn(`[refresh] ${label} skipped: ${e.message}`);
    return false;
  }
}

/**
 * @param {{platform:string, scrape:string, analyze:string, generate:string}} cfg
 */
export async function runRefresh(cfg) {
  console.log(`[refresh] ${cfg.platform}: pulling last 7 days -> analyze -> generate 14 drafts`);

  if (hasApifyToken()) {
    await step(`${cfg.platform} scrape (live)`, cfg.scrape);
  } else {
    console.warn(`[refresh] no .secrets/apify.token — skipping live scrape, regenerating from latest analysis. Add the token to pull fresh ${cfg.platform} data weekly.`);
  }
  await step(`${cfg.platform} analyze`, cfg.analyze);
  // generate must succeed — it writes the 14 drafts + syncs to Supabase.
  await run(cfg.generate);
  console.log(`\n[refresh] ${cfg.platform} done — 14 drafts written for the week.`);
}
