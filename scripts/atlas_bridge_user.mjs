// One-off: create a dedicated Atlas "bridge" service account that OutreachOS
// authenticates as to drive Atlas's API (search + send). Additive and
// idempotent — does not touch existing Atlas users. Attaches the account to an
// existing org so it operates on that org's leads.
//
//   node --env-file=.env.local scripts/atlas_bridge_user.mjs
//
// Prints the email + password to paste into ATLAS_USER_EMAIL / ATLAS_USER_PASSWORD.

import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

const EMAIL = "bridge@outreachos.app";
const PASSWORD = `Br!${randomBytes(12).toString("base64url")}`;
const ORG_ID = process.env.ATLAS_BRIDGE_ORG_ID || "135eff7c-4ee6-4c00-a5d9-827fe0041e6a"; // 1M Outreach Agency

async function main() {
  // 1. Auth user (Supabase Auth). Reuse if it already exists.
  let userId;
  const created = await admin.auth.admin.createUser({
    email: EMAIL,
    password: PASSWORD,
    email_confirm: true,
  });
  if (created.error) {
    if (!/already.*registered|exists/i.test(created.error.message)) throw created.error;
    // Exists → look it up and reset the password to the new one.
    const { data: list } = await admin.auth.admin.listUsers();
    const u = list.users.find((x) => x.email?.toLowerCase() === EMAIL);
    if (!u) throw new Error("bridge user exists but could not be found");
    userId = u.id;
    await admin.auth.admin.updateUserById(userId, { password: PASSWORD });
  } else {
    userId = created.data.user.id;
  }

  // 2. Atlas public.users row (FK target for membership).
  const { error: uErr } = await admin.from("users").upsert(
    { id: userId, email: EMAIL, full_name: "OutreachOS Bridge" },
    { onConflict: "id" },
  );
  if (uErr) throw new Error(`users upsert failed: ${uErr.message}`);

  // 3. Org membership → resolves orgId for the JWT guard.
  const { error: mErr } = await admin.from("organization_members").upsert(
    { organization_id: ORG_ID, user_id: userId, role: "owner" },
    { onConflict: "organization_id,user_id" },
  );
  if (mErr) throw new Error(`membership upsert failed: ${mErr.message}`);

  console.log("Bridge account ready. Put these in .env.local:");
  console.log(`ATLAS_USER_EMAIL=${EMAIL}`);
  console.log(`ATLAS_USER_PASSWORD=${PASSWORD}`);
  console.log(`ATLAS_ORG_ID=${ORG_ID}`);
}

main().catch((e) => {
  console.error("bridge setup failed:", e.message);
  process.exit(1);
});
