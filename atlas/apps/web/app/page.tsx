import Link from "next/link";
import { getOptionalUser } from "@/lib/auth";

export default async function Home() {
  const user = await getOptionalUser();
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col items-start justify-center gap-8 px-6 py-24">
      <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
        AI Agency Operating System
      </div>
      <h1 className="text-balance text-5xl font-semibold tracking-tight sm:text-6xl">
        ATLAS — your growth team, autonomous.
      </h1>
      <p className="max-w-2xl text-balance text-lg text-muted-foreground">
        Discover, research, qualify, and convert prospects across all four tiers
        — established businesses, small businesses, solopreneurs, and no-website
        operators. One platform replacing Clay, Apollo, HubSpot, Instantly,
        SEMRush, SimilarWeb, and Claude Research.
      </p>
      <div className="flex gap-3">
        {user ? (
          <Link
            href="/dashboard"
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            Open dashboard
          </Link>
        ) : (
          <>
            <Link
              href="/signup"
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Get started
            </Link>
            <Link
              href="/login"
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:border-foreground/30"
            >
              Sign in
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
