const postgres = require("postgres");
const url = process.env.DIRECT_URL;
(async () => {
  const sql = postgres(url, { max: 1, connect_timeout: 15, prepare: false });
  try {
    const [tables] = await sql`SELECT count(*)::int as n FROM information_schema.tables WHERE table_schema='public'`;
    const [rls] = await sql`SELECT count(*)::int as n FROM pg_tables WHERE schemaname='public' AND rowsecurity=true`;
    const [actors] = await sql`SELECT count(*)::int as n FROM apify_actors`;
    const [policies] = await sql`SELECT count(*)::int as n FROM pg_policies WHERE schemaname='public'`;
    const sample = await sql`SELECT label, source, supported_tiers FROM apify_actors LIMIT 4`;
    console.log("Tables (public):", tables.n);
    console.log("Tables with RLS enabled:", rls.n);
    console.log("RLS policies:", policies.n);
    console.log("Seeded actors:", actors.n);
    console.log("Sample actors:");
    sample.forEach(a => console.log(`  - ${a.label} (${a.source}) tiers=${a.supported_tiers}`));
  } catch (e) {
    console.error("FAIL:", e.message);
  } finally {
    await sql.end();
  }
})();
