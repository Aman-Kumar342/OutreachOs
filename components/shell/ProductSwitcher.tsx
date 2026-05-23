"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { ChevronsUpDown, Check } from "lucide-react";
import { PRODUCTS, type Product } from "./nav";

export function ProductSwitcher({ active }: { active: Product }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const ActiveIcon = active.icon;

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="switcher" ref={ref}>
      <button className="switcher-trigger" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <span className="brand-mark" style={{ background: active.color, boxShadow: `0 2px 8px ${active.color}55` }}>
          <ActiveIcon size={17} />
        </span>
        <div className="switcher-meta">
          <div className="brand-name">{active.name}</div>
          <div className="brand-sub">{active.sub}</div>
        </div>
        <ChevronsUpDown size={15} className="switcher-chev" />
      </button>

      {open && (
        <div className="switcher-menu">
          <div className="switcher-menu-label">Products</div>
          {PRODUCTS.map((p) => {
            const Icon = p.icon;
            const isActive = p.id === active.id;
            return (
              <Link
                key={p.id}
                href={p.home}
                className={`switcher-item${isActive ? " active" : ""}`}
                onClick={() => setOpen(false)}
              >
                <span className="switcher-item-mark" style={{ background: p.color }}>
                  <Icon size={14} />
                </span>
                <div className="switcher-item-meta">
                  <span className="switcher-item-name">{p.name}</span>
                  <span className="switcher-item-sub">{p.sub}</span>
                </div>
                {isActive && <Check size={15} className="switcher-item-check" />}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
