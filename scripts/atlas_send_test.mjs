// One-off send-path verification. Creates ONE test lead pointing at a controlled
// email, then drives Atlas's real prepare -> approve(send) -> sequence path.
// Prints the created ids for cleanup. Run:
//   node --env-file=.env.local scripts/atlas_send_test.mjs <recipient-email>

import { createClient } from "@supabase/supabase-js";

const RECIPIENT = process.argv[2];
if (!RECIPIENT) { console.error("usage: atlas_send_test.mjs <email>"); process.exit(1); }

const ORG = process.env.ATLAS_BRIDGE_ORG_ID || "135eff7c-4ee6-4c00-a5d9-827fe0041e6a";
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

async function token() {
  const supa = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { data, error } = await supa.auth.signInWithPassword({ email: process.env.ATLAS_USER_EMAIL, password: process.env.ATLAS_USER_PASSWORD });
  if (error) throw new Error(`auth: ${error.message}`);
  return data.session.access_token;
}
const T = await token();
const api = async (method, path, body) => {
  const res = await fetch(`${process.env.ATLAS_API_URL}${path}`, {
    method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${T}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const t = await res.text();
  return { status: res.status, json: t ? JSON.parse(t) : {} };
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 1. Create test company + contact + lead.
const { data: company, error: cErr } = await admin.from("companies").insert({
  organization_id: ORG, tier: "B", name: "[TEST] Atlas Bridge Verify", domain: "example-test.com",
  website_url: "https://example-test.com", industry: "Software", employee_range: "11-50",
  country: "US", primary_source: "manual",
}).select().single();
if (cErr) { console.error("company:", cErr.message); process.exit(1); }

const { data: contact, error: ctErr } = await admin.from("contacts").insert({
  organization_id: ORG, company_id: company.id, full_name: "Adarsh Kumar", first_name: "Adarsh",
  title: "Founder", is_decision_maker: true, email: RECIPIENT, email_status: "valid", source: "manual",
}).select().single();
if (ctErr) { console.error("contact:", ctErr.message); process.exit(1); }

const { data: lead, error: lErr } = await admin.from("leads").insert({
  organization_id: ORG, company_id: company.id, primary_contact_id: contact.id, tier: "B",
  pipeline_stage: "qualified", status: "active", analysis_status: "done",
  overall_score: 72, ai_opportunity_score: 70, budget_score: 65, priority_score: 75,
  est_monthly_value_cents: 600000,
  top_opportunities: [{ title: "AI Booking Automation", recommendedService: "AI Booking Automation", painPoint: "Manual appointment scheduling", revenueImpact: "high" }],
}).select().single();
if (lErr) { console.error("lead:", lErr.message); process.exit(1); }

console.log(`CREATED  lead=${lead.id} company=${company.id} contact=${contact.id}  -> ${RECIPIENT}`);

// 2. Prepare outreach (queues the draft-writing agent).
const prep = await api("POST", `/api/v1/outreach/leads/${lead.id}/prepare`);
console.log(`PREPARE  HTTP ${prep.status} ${JSON.stringify(prep.json.data ?? prep.json)}`);

// 3. Poll for drafts to be generated.
let drafts = [];
for (let i = 0; i < 30; i++) {
  await sleep(4000);
  const d = await api("GET", `/api/v1/outreach/drafts?leadId=${lead.id}`);
  drafts = d.json.data ?? d.json ?? [];
  const ld = await admin.from("leads").select("outreach_status").eq("id", lead.id).single();
  process.stdout.write(`  poll ${i + 1}: drafts=${Array.isArray(drafts) ? drafts.length : 0} status=${ld.data?.outreach_status}\n`);
  if (Array.isArray(drafts) && drafts.length > 0) break;
}
if (!Array.isArray(drafts) || drafts.length === 0) {
  console.error("No drafts generated in time — leaving lead in place for inspection.");
  process.exit(2);
}

// 4. Approve + send (sends step 1 via Gmail, starts the sequence).
const approve = await api("POST", `/api/v1/outreach/leads/${lead.id}/approve`);
console.log(`APPROVE  HTTP ${approve.status} ${JSON.stringify(approve.json.data ?? approve.json)}`);

// 5. Confirm a sent email row exists.
await sleep(3000);
const { data: emails } = await admin.from("emails").select("direction,status,subject,sent_at").eq("lead_id", lead.id).order("created_at", { ascending: false }).limit(3);
console.log("EMAILS:", JSON.stringify(emails));
console.log(`\nCLEANUP later with: lead=${lead.id} company=${company.id} contact=${contact.id}`);
