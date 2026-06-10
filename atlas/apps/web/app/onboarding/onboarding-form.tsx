"use client";
import { useActionState } from "react";
import { createOrgAction, type OnboardingState } from "./actions";

export function OnboardingForm() {
  const [state, formAction, isPending] = useActionState<OnboardingState, FormData>(
    createOrgAction,
    null,
  );

  return (
    <>
      {state?.error && (
        <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-400">
          {state.error}
        </div>
      )}
      <form action={formAction} className="space-y-4">
        <label className="block">
          <span className="text-xs font-medium text-muted-foreground">Your name</span>
          <input name="full_name" className="mt-1 block w-full rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-muted-foreground">Agency name</span>
          <input name="org_name" required placeholder="Acme AI Agency" className="mt-1 block w-full rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" />
        </label>
        <button
          type="submit"
          disabled={isPending}
          className="w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
        >
          {isPending ? "Creating…" : "Create agency & continue"}
        </button>
      </form>
    </>
  );
}
