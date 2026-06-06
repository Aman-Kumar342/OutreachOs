import postgres from "postgres";
const sql = postgres(process.env.DIRECT_URL, { max: 1, prepare: false, onnotice: () => {} });
const t = await sql`select count(*)::int n from leads`;
const recent = await sql`select c.name, c.country, c.city, l.discovery_query, l.created_at from leads l join companies c on c.id=l.company_id order by l.created_at desc limit 6`;
console.log(`TOTAL leads now: ${t[0].n} (was 781)`);
console.log("most recent:");
for (const r of recent) console.log(`  ${r.name} | ${r.city || ""} ${r.country || ""} | q=${(r.discovery_query || "").slice(0, 32)}`);
await sql.end();
