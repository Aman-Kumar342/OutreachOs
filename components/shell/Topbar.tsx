"use client";

import { usePathname } from "next/navigation";
import { Search, Calendar } from "lucide-react";
import { titleForPath } from "./nav";

export function Topbar() {
  const pathname = usePathname();
  const title = titleForPath(pathname);

  return (
    <header className="topbar">
      <h1>{title}</h1>
      <span className="topbar-spacer" />
      <div className="searchbox">
        <Search size={15} />
        <input placeholder="Search opportunities, leads, deals…" aria-label="Search" />
        <span className="kbd">⌘K</span>
      </div>
      <div className="date-pill">
        <Calendar size={14} />
        <span>This week</span>
      </div>
    </header>
  );
}
