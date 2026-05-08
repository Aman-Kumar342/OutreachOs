// Read/write helper for state/x-drafts.json from the API routes.
// Server only. The page reads the same file fresh via db.getXDrafts().
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { XDrafts, XDraft } from "@/lib/db/types";

const FILE = join(process.cwd(), "state/x-drafts.json");

export function readDrafts(): XDrafts {
  return JSON.parse(readFileSync(FILE, "utf8"));
}

export function updateDraft(id: string, patch: Partial<XDraft>): XDraft | null {
  const data = readDrafts();
  const idx = data.drafts.findIndex((d) => d.id === id);
  if (idx === -1) return null;
  data.drafts[idx] = { ...data.drafts[idx], ...patch };
  writeFileSync(FILE, JSON.stringify(data, null, 2));
  return data.drafts[idx];
}
