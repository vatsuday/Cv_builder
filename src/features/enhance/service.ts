import { z } from "zod";
import { runAi, isMockProvider } from "@/lib/ai";
import { getResume, updateResume } from "@/features/resume/service";
import { parseContent } from "@/features/resume/content";
import { collectTargets, type Suggestion, type Target } from "./shared";
export { collectTargets };
export type { Suggestion, Target } from "./shared";
import { enhanceBatchSystemPrompt } from "./prompts";
import { checkFabrication } from "./fabrication";

/* Enhancer: generates per-field improvement suggestions. Nothing is applied until the user
   accepts and saves the edited content back through the normal resume update. */


export const suggestSchema = z.object({
  targets: z.array(z.object({
    sectionId: z.string(),
    itemId: z.string().optional(),
    bulletIndex: z.number().int().min(0).optional(),
    field: z.enum(["summary", "bullet", "description"]),
    original: z.string().min(1).max(2000),
  })).min(1).max(40),
});
export type SuggestInput = z.infer<typeof suggestSchema>;


const BATCH_SIZE = 12;
const MAX_CONCURRENCY = 4;

/** Enhance one batch of targets in a single AI call. Falls back to originals on parse failure. */
async function enhanceBatch(userId: string, batch: Target[], targetRole: string, offline: boolean): Promise<Suggestion[]> {
  const payload = batch.map((t, i) => ({ id: i, field: t.field, text: t.original }));
  const maxTokens = Math.min(4000, 300 + batch.reduce((a, t) => a + Math.ceil(t.original.length / 3), 0));
  const res = await runAi({ userId, feature: "improve", system: enhanceBatchSystemPrompt(targetRole || undefined), messages: [{ role: "user", content: JSON.stringify(payload) }], maxTokens });

  const byId = new Map<number, { improved: string; why: string[] }>();
  try {
    const arr = JSON.parse(res.text.match(/\[[\s\S]*\]/)?.[0] ?? "[]") as { id?: unknown; improved?: unknown; why?: unknown }[];
    for (const o of arr) {
      if (typeof o.id !== "number") continue;
      const improved = typeof o.improved === "string" ? o.improved.trim().replace(/^[-•*]\s*/, "") : "";
      const why = Array.isArray(o.why) ? o.why.filter((w): w is string => typeof w === "string").slice(0, 3) : [];
      byId.set(o.id, { improved, why });
    }
  } catch { /* keep originals */ }

  return batch.map((t, i) => {
    const got = byId.get(i);
    let improved = got?.improved && got.improved.length ? got.improved : t.original;
    let why = got?.why ?? [];
    const check = checkFabrication(t.original, improved);
    let warning: string | null = null;
    if (!check.ok) {
      const added = [...check.addedNumbers, ...check.addedClaims].slice(0, 4).join(", ");
      warning = `The AI added information not in your original (${added}), so this suggestion was blocked. Your text is unchanged.`;
      improved = t.original;
      why = [];
    }
    return { ...t, improved, why, warning, unchanged: improved === t.original, offline };
  });
}

export async function suggestEnhancements(userId: string, resumeId: string, input: SuggestInput): Promise<Suggestion[]> {
  const resume = await getResume(userId, resumeId);
  const offline = isMockProvider();
  const batches: Target[][] = [];
  for (let i = 0; i < input.targets.length; i += BATCH_SIZE) batches.push(input.targets.slice(i, i + BATCH_SIZE));

  // Run batches with bounded concurrency (respects the AI rate limiter, keeps latency low).
  const results: Suggestion[][] = new Array(batches.length);
  let next = 0;
  async function worker() {
    while (next < batches.length) {
      const idx = next++;
      results[idx] = await enhanceBatch(userId, batches[idx], resume.targetRole, offline);
    }
  }
  await Promise.all(Array.from({ length: Math.min(MAX_CONCURRENCY, batches.length) }, worker));
  return results.flat();
}

/** Apply accepted suggestions to the content and save as a new "AI Enhanced" version. */
export const applySchema = z.object({
  accepted: z.array(z.object({
    sectionId: z.string(),
    itemId: z.string().optional(),
    bulletIndex: z.number().int().min(0).optional(),
    field: z.enum(["summary", "bullet", "description"]),
    text: z.string().max(2000),
  })).min(1).max(60),
});
export type ApplyInput = z.infer<typeof applySchema>;

export async function applyEnhancements(userId: string, resumeId: string, input: ApplyInput) {
  const resume = await getResume(userId, resumeId);
  const content = parseContent(resume.content);
  for (const a of input.accepted) {
    const section = content.sections.find((s) => s.id === a.sectionId);
    if (!section) continue;
    if (a.field === "summary") { section.text = a.text; continue; }
    const item = section.items.find((i) => i.id === a.itemId);
    if (!item) continue;
    if (a.field === "description") item.description = a.text;
    else if (a.field === "bullet" && a.bulletIndex !== undefined && a.bulletIndex < item.bullets.length) item.bullets[a.bulletIndex] = a.text;
  }
  // Snapshot the pre-enhancement state, then save.
  const { createVersion } = await import("@/features/resume/service");
  await createVersion(userId, resumeId, "Before AI enhancement");
  const updated = await updateResume(userId, resumeId, { content });
  await createVersion(userId, resumeId, "AI Enhanced");
  return { content: updated.content, applied: input.accepted.length };
}
