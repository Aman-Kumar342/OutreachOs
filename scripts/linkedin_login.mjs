// CLI: run the automated linkedin-cli LOGIN against the bound session, using credentials from
// Atlas/.env (so the password is never passed as a shell argument). The session owner
// (scripts/linkedin_session.mjs) must already be running + bound. LinkedIn usually shows a
// checkpoint (email/SMS code) on a fresh automated login — solve it in the open browser window.
//
//   node scripts/linkedin_login.mjs

import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";

const ENV_PATH = process.env.ATLAS_ENV || "D:/Work/Outreachos/Atlas/.env";

const env = {};
for (const line of readFileSync(ENV_PATH, "utf8").split(/\r?\n/)) {
  const m = /^(LINKEDIN_[A-Z_]+)=(.*)$/.exec(line);
  if (m) env[m[1]] = m[2];
}

const bin = (env.LINKEDIN_CLI_BIN || "linkedin-cli").trim();
const session = env.LINKEDIN_CLI_SESSION || "atlas";

if (!env.LINKEDIN_USERNAME || !env.LINKEDIN_PASSWORD) {
  console.error(`[login] LINKEDIN_USERNAME/PASSWORD not set in ${ENV_PATH}`);
  process.exit(2);
}

console.log(`[login] authenticating ${env.LINKEDIN_USERNAME} on session "${session}" — solve any checkpoint in the browser window`);

const child = spawn(bin, ["login", "--json", "--session", session], {
  env: { ...process.env, ...env, PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8" },
  stdio: "inherit",
  shell: false,
});
child.on("error", (e) => { console.error(`[login] could not run: ${e.message}`); process.exit(1); });
child.on("close", (code) => process.exit(code ?? 0));
