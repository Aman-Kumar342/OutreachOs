// Read/write helper for state/linkedin-drafts.json from the API routes.
// Server only. The page reads the same file fresh via db.getLinkedinDrafts().
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { writeStateDoc } from "@/lib/db/write";
import type { LinkedinDrafts, LinkedinDraft } from "@/lib/db/types";

const FILE = join(process.cwd(), "state/linkedin-drafts.json");

export function readDrafts(): LinkedinDrafts {
  return JSON.parse(readFileSync(FILE, "utf8"));
}

// Write-through: updates the local file AND Supabase (app_state row "linkedin-drafts").
export async function updateDraft(id: string, patch: Partial<LinkedinDraft>): Promise<LinkedinDraft | null> {
  const data = readDrafts();
  const idx = data.drafts.findIndex((d) => d.id === id);
  if (idx === -1) return null;
  data.drafts[idx] = { ...data.drafts[idx], ...patch };
  await writeStateDoc("linkedin-drafts", data);
  return data.drafts[idx];
}
