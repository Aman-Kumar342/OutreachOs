const postgres = require("postgres");
const fs = require("fs");
const path = require("path");

const url = process.env.DIRECT_URL;
const file = process.argv[2];
if (!url || !file) {
  console.error("Usage: DIRECT_URL=... node run-sql.cjs <file.sql>");
  process.exit(1);
}

(async () => {
  const sql = postgres(url, { max: 1, connect_timeout: 15, prepare: false });
  try {
    const content = fs.readFileSync(path.resolve(file), "utf8");
    await sql.unsafe(content);
    console.log(`✅ Applied: ${file}`);
  } catch (e) {
    console.error(`❌ Failed on ${file}:`, e.message);
    process.exitCode = 1;
  } finally {
    await sql.end();
  }
})();
