"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus, Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/Toast";

/**
 * Creates the linkedin_accounts row the whole Studio gates on. Shown only when no account exists yet
 * AND the sidecar session is logged in (Atlas derives the identity from whoami).
 */
export function RegisterAccountButton({ loggedIn }: { loggedIn: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  async function register() {
    if (busy) return;
    setBusy(true);
    try {
      const r = await fetch("/api/atlas/linkedin/accounts", { method: "POST" }).then((x) => x.json());
      const inner = r?.result?.data ?? r?.result ?? r;
      if (r.ok && inner?.ok) {
        toast(inner.created ? `Registered ${inner.account?.name ?? "account"}` : "Account already registered", "success");
        router.refresh();
      } else {
        toast(inner?.message || inner?.error || r.error || "Registration failed", "error");
      }
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  if (!loggedIn) {
    return (
      <div className="text-muted fs-13" style={{ padding: "24px 0", textAlign: "center", lineHeight: 1.6 }}>
        No LinkedIn account registered yet. First start the session owner and log in:<br />
        <code className="mono fs-12">node scripts/linkedin_session.mjs</code> → <code className="mono fs-12">linkedin-cli login --session atlas</code>
        <br />then return here to register the account.
      </div>
    );
  }

  return (
    <div className="stack" style={{ alignItems: "center", gap: 10, padding: "24px 0", textAlign: "center" }}>
      <div className="text-muted fs-13">Session is logged in. Register this identity as the active sending account to enable discovery + outreach.</div>
      <button className="btn btn-accent" disabled={busy} onClick={register}>
        {busy ? <Loader2 size={14} className="spin" /> : <UserPlus size={14} />} Register this account
      </button>
    </div>
  );
}
