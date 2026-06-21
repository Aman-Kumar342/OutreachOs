// Launch the Atlas API as a DETACHED process (its own process group) so it survives the parent
// shell exiting and console-control events. Logs to ~/atlas.out. Prints the pid and exits.
//   node start-atlas.mjs
import { spawn, execSync } from "node:child_process";
import { openSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

// Kill any existing Atlas instance first, so a restart never stacks zombies fighting over :4000.
try {
  const out = execSync('wmic process where "name=\'node.exe\'" get ProcessId,CommandLine /format:list', { encoding: "utf8" });
  for (const block of out.split(/\n\s*\n/)) {
    if (/main\.ts/i.test(block) && !/start-atlas\.mjs/i.test(block)) {
      const m = block.match(/ProcessId=(\d+)/);
      if (m) { try { execSync(`taskkill /F /PID ${m[1]}`); } catch {} }
    }
  }
} catch {}

const apiDir = join(dirname(fileURLToPath(import.meta.url)), "apps", "api");
const logPath = join(homedir(), "atlas.out");
const fd = openSync(logPath, "a");

const child = spawn(
  process.execPath,
  ["-r", "@swc-node/register", "-r", "tsconfig-paths/register", "src/main.ts"],
  { cwd: apiDir, detached: true, stdio: ["ignore", fd, fd], windowsHide: true },
);
child.unref();
console.log(`atlas launched detached — pid ${child.pid}, logs -> ${logPath}`);
process.exit(0);
