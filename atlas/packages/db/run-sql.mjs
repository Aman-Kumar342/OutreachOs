// Run one or more .sql files against DIRECT_URL using postgres.js (psql-free).
// Lives in packages/db so it resolves the `postgres` dependency. Files idempotent.
//
//   node --env-file=.env packages/db/run-sql.mjs <file.sql> [<file.sql> ...]
// (run from the Atlas repo root; SQL paths are relative to the root)

import postgres from "postgres";
import { readFileSync } from "node:fs";

const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!url) {
  console.error("DIRECT_URL or DATABASE_URL must be set");
  process.exit(1);
}

// --tolerant: log "already exists"-style errors and continue (idempotent re-runs).
const tolerant = process.argv.includes("--tolerant");
const files = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (files.length === 0) {
  console.error("usage: run-sql.mjs [--tolerant] <file.sql> [...]");
  process.exit(1);
}

const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });

let hardFail = false;
for (const file of files) {
  const content = readFileSync(file, "utf8");
  process.stdout.write(`-> ${file} ... `);
  try {
    await sql.unsafe(content);
    console.log("ok");
  } catch (e) {
    if (tolerant) {
      console.log(`skipped (${e.message})`);
    } else {
      console.log("FAILED");
      console.error(e.message);
      hardFail = true;
      break;
    }
  }
}
await sql.end();
console.log(hardFail ? "Stopped on error." : "Done.");
process.exit(hardFail ? 1 : 0);
