import { z } from "zod";
import { runAi, isMockProvider } from "@/lib/ai";
import { getResume, updateResume } from "@/features/resume/service";
import { parseContent } from "@/features/resume/content";
import { collectTargets, type Suggestion, type Target } from "./shared";
export { collectTargets };
export type { Suggestion, Target } from "./shared";
import { enhanceSystemPrompt } from "./prompts";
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


async function enhanceOne(userId: string, t: Target, targetRole: string): Promise<Suggestion> {
  const res = await runAi({ userId, feature: "improve", system: enhanceSystemPrompt(t.field, targetRole || undefined), messages: [{ role: "user", content: t.original }] });
  let improved = t.original;
  let why: string[] = [];
  try {
    const j = JSON.parse(res.text.match(/\{[\s\S]*\}/)?.[0] ?? "{}") as { improved?: unknown; why?: unknown };
    if (typeof j.improved === "string" && j.improved.trim()) improved = j.improved.trim().replace(/^[-•*]\s*/, "");
    if (Array.isArray(j.why)) why = j.why.filter((w): w is string => typeof w === "string").slice(0, 4);
  } catch { /* keep original */ }

  const check = checkFabrication(t.original, improved);
  let warning: string | null = null;
  if (!check.ok) {
    // The model added a fact — reject the suggestion to protect the user.
    const added = [...check.addedNumbers, ...check.addedClaims].slice(0, 4).join(", ");
    warning = `The AI added information not in your original (${added}), so this suggestion was blocked. Your text is unchanged.`;
    improved = t.original;
    why = [];
  }
  return { ...t, improved, why, warning, unchanged: improved === t.original, offline: isMockProvider() };
}

export async function suggestEnhancements(userId: string, resumeId: string, input: SuggestInput): Promise<Suggestion[]> {
  const resume = await getResume(userId, resumeId);
  // Sequential to respect the AI rate limiter and keep costs predictable.
  const out: Suggestion[] = [];
  for (const t of input.targets) out.push(await enhanceOne(userId, t, resume.targetRole));
  return out;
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
