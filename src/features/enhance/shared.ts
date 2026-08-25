import type { ResumeContent } from "@/features/resume/content";

export type EnhanceField = "summary" | "bullet" | "description";
export interface Target { sectionId: string; itemId?: string; bulletIndex?: number; field: EnhanceField; original: string }
export interface Suggestion extends Target { improved: string; why: string[]; warning: string | null; unchanged: boolean; offline: boolean }

/** Collect all enhanceable targets from a resume's content. Pure — safe on the client. */
export function collectTargets(content: ResumeContent): Target[] {
  const out: Target[] = [];
  for (const s of content.sections) {
    if (s.type === "summary" && s.text.trim().length >= 15) out.push({ sectionId: s.id, field: "summary", original: s.text.trim() });
    for (const item of s.items) {
      item.bullets.forEach((b, i) => { if (b.trim().length >= 8) out.push({ sectionId: s.id, itemId: item.id, bulletIndex: i, field: "bullet", original: b.trim() }); });
      if (item.description.trim().length >= 15) out.push({ sectionId: s.id, itemId: item.id, field: "description", original: item.description.trim() });
    }
  }
  return out;
}
