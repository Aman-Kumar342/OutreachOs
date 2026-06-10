import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { signOutAction } from "../(auth)/actions";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/settings/business", label: "Business Profile" },
  { href: "/discover", label: "Discover" },
  { href: "/leads", label: "Leads" },
  { href: "/crm", label: "CRM" },
  { href: "/campaigns", label: "Campaigns" },
  { href: "/outreach", label: "Outreach" },
  { href: "/reports", label: "Reports" },
  { href: "/settings", label: "Settings" },
] as const;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 overflow-y-auto border-r border-border bg-card/30 px-3 py-4 md:flex md:flex-col">
        <Link href="/dashboard" className="px-2 py-1 text-sm font-semibold tracking-tight">
          ATLAS
        </Link>
        <nav className="mt-6 flex flex-col gap-0.5">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-2 border-t border-border pt-3 text-xs">
          <div className="truncate px-2 text-muted-foreground" title={user.email ?? ""}>
            {user.email}
          </div>
          <form action={signOutAction}>
            <button type="submit" className="rounded-md px-2 py-1 text-left text-muted-foreground hover:bg-muted hover:text-foreground">
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <main className="flex-1 px-6 py-6 md:px-10 md:py-8">{children}</main>
    </div>
  );
}
