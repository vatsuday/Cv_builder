import { z } from "zod";
import { SECTION_KEYS } from "@/features/profile/sections";
import { contentSchema } from "./content";

export const TEMPLATES = [
  { id: "ats-professional", name: "ATS Professional", description: "Clean single-column layout that every applicant tracking system parses reliably." },
  { id: "modern", name: "Modern", description: "Clean sans-serif with a colour accent. Good default for most roles." },
  { id: "classic", name: "Classic", description: "Traditional serif layout. Conservative industries, academia." },
  { id: "minimal", name: "Minimal", description: "Maximum whitespace, no decoration. ATS-safest." },
] as const;
export type TemplateId = (typeof TEMPLATES)[number]["id"];
const templateIds = TEMPLATES.map((t) => t.id) as [TemplateId, ...TemplateId[]];

// Resume-level sections = profile sections + summary (basics-derived).
export const RESUME_SECTION_KEYS = ["summary", ...SECTION_KEYS] as const;
export type ResumeSectionKey = (typeof RESUME_SECTION_KEYS)[number];

export const resumeConfigSchema = z.object({
  sections: z.array(z.object({ key: z.enum(RESUME_SECTION_KEYS), enabled: z.boolean() })).default([]),
  excludedItemIds: z.array(z.string()).max(1000).default([]),
  overrides: z.object({ headline: z.string().max(200).optional(), summary: z.string().max(3000).optional() }).default({}),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#2563eb"),
  fontSize: z.enum(["small", "normal", "large"]).default("normal"),
});
export type ResumeConfig = z.infer<typeof resumeConfigSchema>;

export const DEFAULT_SECTION_ORDER: ResumeSectionKey[] = [
  "summary", "experiences", "projects", "skills", "educations", "certifications", "achievements", "publications", "volunteering", "languages", "socialLinks",
];

/** Fill missing sections with defaults so old configs survive new sections. */
export function normalizeConfig(raw: unknown): ResumeConfig {
  const parsed = resumeConfigSchema.safeParse(raw ?? {});
  const cfg = parsed.success ? parsed.data : resumeConfigSchema.parse({});
  const seen = new Set(cfg.sections.map((s) => s.key));
  for (const key of DEFAULT_SECTION_ORDER) if (!seen.has(key)) cfg.sections.push({ key, enabled: true });
  return cfg;
}

export const createResumeSchema = z.object({
  title: z.string().trim().min(1, "Give your resume a name").max(100),
  targetRole: z.string().trim().max(100).default(""),
  templateId: z.enum(templateIds).default("modern"),
});
export type CreateResumeInput = z.infer<typeof createResumeSchema>;

export const updateResumeSchema = z.object({
  title: z.string().trim().min(1).max(100).optional(),
  targetRole: z.string().trim().max(100).optional(),
  templateId: z.enum(templateIds).optional(),
  config: resumeConfigSchema.partial().optional(),
  content: contentSchema.optional(),
});
export type UpdateResumeInput = z.infer<typeof updateResumeSchema>;

export const createVersionSchema = z.object({ label: z.string().trim().max(80).default("") });
