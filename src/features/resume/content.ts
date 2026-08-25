import { z } from "zod";

/* The resume's own structured content — the single source of truth for analysis, enhancement,
   editing and rendering. Parsed from an upload or typed in the editor. Browser-safe module. */

export const SECTION_TYPES = ["summary", "experience", "education", "projects", "skills", "certifications", "achievements", "languages", "custom"] as const;
export type SectionType = (typeof SECTION_TYPES)[number];

const str = (max: number) => z.string().max(max).default("");

export const itemSchema = z.object({
  id: z.string().min(1),
  title: str(200),        // job title / degree / project name / skill group / cert name
  subtitle: str(200),     // company / institution / issuer
  dateRange: str(80),
  location: str(120),
  description: str(3000),
  bullets: z.array(z.string().max(600)).max(30).default([]),
  tags: z.array(z.string().max(80)).max(50).default([]), // technologies / skill lists
});
export type ResumeItem = z.infer<typeof itemSchema>;

export const sectionSchema = z.object({
  id: z.string().min(1),
  type: z.enum(SECTION_TYPES),
  title: z.string().min(1).max(80),
  text: str(3000),        // used by summary/custom paragraphs
  items: z.array(itemSchema).max(60).default([]),
});
export type ResumeSection = z.infer<typeof sectionSchema>;

export const headerSchema = z.object({
  name: str(120),
  title: str(160),
  email: str(254),
  phone: str(40),
  location: str(120),
  links: z.array(z.string().max(300)).max(10).default([]),
});
export type ResumeHeader = z.infer<typeof headerSchema>;

export const contentSchema = z.object({ header: headerSchema.prefault({}), sections: z.array(sectionSchema).max(30).default([]) });
export type ResumeContent = z.infer<typeof contentSchema>;

export const DEFAULT_TITLES: Record<SectionType, string> = {
  summary: "Professional Summary", experience: "Experience", education: "Education", projects: "Projects", skills: "Skills",
  certifications: "Certifications", achievements: "Achievements", languages: "Languages", custom: "Additional",
};

let counter = 0;
export const newId = (prefix = "x") => `${prefix}_${Date.now().toString(36)}_${(++counter).toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

export const blankItem = (): ResumeItem => ({ id: newId("i"), title: "", subtitle: "", dateRange: "", location: "", description: "", bullets: [], tags: [] });
export const blankSection = (type: SectionType, title = DEFAULT_TITLES[type]): ResumeSection => ({ id: newId("s"), type, title, text: "", items: [] });

export function blankContent(): ResumeContent {
  return { header: { name: "", title: "", email: "", phone: "", location: "", links: [] }, sections: [blankSection("summary"), blankSection("experience"), blankSection("education"), blankSection("skills")] };
}

/** Parse stored JSON defensively; never throw on legacy/corrupt data. */
export function parseContent(raw: unknown): ResumeContent {
  const r = contentSchema.safeParse(typeof raw === "string" ? safeJson(raw) : raw);
  return r.success ? r.data : blankContent();
}
function safeJson(s: string): unknown { try { return JSON.parse(s); } catch { return {}; } }

/** Flat plain text (ATS-style) of the content. */
export function contentToText(c: ResumeContent): string {
  const h = c.header;
  const out: string[] = [h.name, h.title, h.email, h.phone, h.location, ...h.links];
  for (const s of c.sections) {
    out.push(s.title.toUpperCase());
    if (s.text) out.push(s.text);
    for (const i of s.items) out.push([i.title, i.subtitle, i.location, i.dateRange].filter(Boolean).join(" | "), i.description, ...i.bullets.map((b) => `- ${b}`), i.tags.join(", "));
  }
  return out.filter(Boolean).join("\n");
}

export function wordCount(c: ResumeContent): number {
  return contentToText(c).split(/\s+/).filter(Boolean).length;
}
