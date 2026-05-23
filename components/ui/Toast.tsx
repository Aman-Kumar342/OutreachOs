"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { Check, AlertTriangle, Info, X } from "lucide-react";

type ToastKind = "success" | "error" | "info" | "warning";
type Toast = { id: number; kind: ToastKind; text: string };

type ToastCtx = { toast: (text: string, kind?: ToastKind) => void };

const Ctx = createContext<ToastCtx | null>(null);

export function useToast(): ToastCtx {
  const ctx = useContext(Ctx);
  // Degrade to a no-op-ish fallback if used outside the provider (never throws).
  if (!ctx) return { toast: (t) => console.warn("[toast]", t) };
  return ctx;
}

const ICON: Record<ToastKind, typeof Check> = { success: Check, error: AlertTriangle, info: Info, warning: AlertTriangle };
const TONE: Record<ToastKind, string> = {
  success: "var(--positive)",
  error: "var(--red)",
  info: "var(--accent-strong)",
  warning: "var(--amber)",
};

let counter = 0;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const remove = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const toast = useCallback((text: string, kind: ToastKind = "info") => {
    const id = ++counter;
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => remove(id), 4200);
  }, [remove]);

  return (
    <Ctx.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        style={{ position: "fixed", bottom: 20, right: 20, zIndex: 9999, display: "flex", flexDirection: "column", gap: 8, maxWidth: 380 }}
      >
        {toasts.map((t) => {
          const Icon = ICON[t.kind];
          return (
            <div
              key={t.id}
              className="card fade-up"
              style={{
                display: "flex", alignItems: "flex-start", gap: 10, padding: "10px 12px",
                borderLeft: `3px solid ${TONE[t.kind]}`, boxShadow: "0 6px 24px rgba(0,0,0,0.12)",
                background: "var(--surface, #fff)",
              }}
            >
              <Icon size={15} style={{ color: TONE[t.kind], flexShrink: 0, marginTop: 1 }} />
              <span className="fs-13" style={{ flex: 1, lineHeight: 1.4 }}>{t.text}</span>
              <button onClick={() => remove(t.id)} className="btn btn-ghost" style={{ padding: 2, height: "auto", minHeight: 0 }} aria-label="Dismiss">
                <X size={13} />
              </button>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}
