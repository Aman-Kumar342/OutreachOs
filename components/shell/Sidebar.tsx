"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { productForPath } from "./nav";
import { ProductSwitcher } from "./ProductSwitcher";

export function Sidebar({ pendingApprovals = 0 }: { pendingApprovals?: number }) {
  const pathname = usePathname();
  const product = productForPath(pathname);

  // Mail "needs you" badge — fetched client-side so it never blocks page render.
  const [mailNeedsYou, setMailNeedsYou] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () => fetch("/api/mail/needs-you").then((r) => r.json()).then((d) => { if (alive) setMailNeedsYou(d.count ?? 0); }).catch(() => {});
    load();
    const t = setInterval(load, 60_000); // refresh each minute
    return () => { alive = false; clearInterval(t); };
  }, [pathname]);

  const isActive = (href: string) =>
    href === product.home ? pathname === product.home : pathname.startsWith(href);

  return (
    <aside className="sidebar">
      <ProductSwitcher active={product} />

      {product.nav.map((group) => (
        <nav className="nav-group" key={group.label}>
          <div className="nav-label">{group.label}</div>
          {group.items.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-item${active ? " active" : ""}`}
              >
                <Icon />
                <span>{item.label}</span>
                {item.href === "/approvals" && pendingApprovals > 0 && (
                  <span className="nav-count">{pendingApprovals}</span>
                )}
                {item.href === "/mail" && mailNeedsYou > 0 && (
                  <span className="nav-count">{mailNeedsYou}</span>
                )}
              </Link>
            );
          })}
        </nav>
      ))}

      <div className="sidebar-footer">
        <div className="user-chip">
          <span className="avatar">AM</span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>Anjali Mehta</div>
            <div style={{ fontSize: 11, color: "var(--faint)" }}>Operator</div>
          </div>
        </div>
      </div>
    </aside>
  );
}
