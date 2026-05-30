// CLI: start the linkedin-cli SESSION OWNER — the one long-lived process that holds the
// stealth browser. Run this ONCE in its own terminal and leave it open; Atlas's LinkedIn
// verbs (search/profile/connect/message) connect to this session by name. You'll see the
// browser, which is also how you clear LinkedIn checkpoints when they appear.
//
//   node scripts/linkedin_session.mjs
//
// Session name comes from $LINKEDIN_CLI_SESSION (default "atlas") and MUST match Atlas's
// LINKEDIN_CLI_SESSION. After it's up, authenticate (once) in another terminal:
//   linkedin-cli login --session atlas
//
// We launch the session owner via the linkedin_session_owner.py shim rather than
// `linkedin-cli session open`, because the package's `session open` calls signal.pause(), which
// crashes on native Windows (Unix-only). The shim provides a Ctrl+C-responsive block and then calls
// the package's real open_bound_session (identical profile dir / bind / checkpoint handling). We also
// force UTF-8 Python I/O so the long-lived process can't crash on non-Latin1 LinkedIn data (cp1252).

import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const session = process.env.LINKEDIN_CLI_SESSION || "atlas";
const python = (process.env.PYTHON_BIN || "python").trim();
const shim = join(dirname(fileURLToPath(import.meta.url)), "linkedin_session_owner.py");

console.log(`[linkedin] starting session owner "${session}" via: ${python} ${shim} ${session}`);
console.log(`[linkedin] keep this terminal open. To authenticate (first run): linkedin-cli login --session ${session}`);

const child = spawn(python, [shim, session], {
  stdio: "inherit",
  env: { ...process.env, PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8" },
  shell: false,
});
child.on("error", (e) => {
  console.error(`[linkedin] could not start the session owner (${e.message}).`);
  console.error(`[linkedin] install the sidecar first:  pip install linkedin-agent-cli && python -m playwright install chromium`);
  process.exit(1);
});
child.on("close", (code) => process.exit(code ?? 0));
