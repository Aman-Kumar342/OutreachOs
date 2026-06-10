"use client";
import Link from "next/link";
import { useActionState } from "react";
import { signInAction, type AuthState } from "../actions";

export default function LoginPage() {
  const [state, formAction, isPending] = useActionState<AuthState, FormData>(
    signInAction,
    null,
  );

  return (
    <div className="space-y-8">
      <div>
        <Link href="/" className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
          ATLAS
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Welcome back. No account?{" "}
          <Link href="/signup" className="underline">Create one</Link>.
        </p>
      </div>

      {state?.error && (
        <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-400">
          {state.error}
        </div>
      )}

      <form action={formAction} className="space-y-4">
        <label className="block">
          <span className="text-xs font-medium text-muted-foreground">Email</span>
          <input name="email" type="email" required autoComplete="email" className="mt-1 block w-full rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-muted-foreground">Password</span>
          <input name="password" type="password" required autoComplete="current-password" className="mt-1 block w-full rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" />
        </label>
        <button
          type="submit"
          disabled={isPending}
          className="w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
        >
          {isPending ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
