import { z } from "zod";
import { contentSchema } from "./content";

export const TEMPLATES = [
  // ATS
  { id: "ats-professional", name: "ATS Professional", category: "ATS", ats: true, description: "Clean single-column layout that every ATS parses reliably.", recommended: "Most roles and applications." },
  { id: "ats-classic", name: "ATS Classic", category: "ATS", ats: true, description: "Traditional serif, uppercase headings, maximum compatibility.", recommended: "Conservative industries." },
  { id: "ats-minimal", name: "ATS Minimal", category: "ATS", ats: true, description: "Lots of whitespace, no decoration — safest possible.", recommended: "When in doubt." },
  { id: "ats-modern", name: "ATS Modern", category: "ATS", ats: true, description: "Single column with a subtle colour accent, still ATS-safe.", recommended: "Modern companies that still screen with ATS." },
  { id: "ats-executive", name: "ATS Executive", category: "ATS", ats: true, description: "Refined serif with clear hierarchy for senior roles.", recommended: "Senior / leadership positions." },
  // Professional
  { id: "professional-classic", name: "Professional Classic", category: "Professional", ats: true, description: "Balanced, formal, easy to read.", recommended: "Corporate roles." },
  { id: "modern-tech", name: "Modern Tech", category: "Modern", ats: true, description: "Sans-serif with an accent bar; developer-friendly.", recommended: "Software / tech roles." },
  { id: "creative-professional", name: "Creative Professional", category: "Creative", ats: false, description: "A tasteful accent and stronger headings. Slightly less ATS-safe.", recommended: "Design-adjacent roles where humans read first." },
] as const;
export type TemplateId = (typeof TEMPLATES)[number]["id"];
const templateIds = TEMPLATES.map((t) => t.id) as [TemplateId, ...TemplateId[]];
export const isAtsTemplate = (id: string) => TEMPLATES.find((t) => t.id === id)?.ats ?? false;

export const resumeConfigSchema = z.object({
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#2563eb"),
  fontFamily: z.enum(["sans", "serif"]).default("sans"),
  fontSize: z.enum(["small", "normal", "large"]).default("normal"),
  spacing: z.enum(["compact", "normal", "relaxed"]).default("normal"),
  margins: z.enum(["narrow", "normal", "wide"]).default("normal"),
  pageSize: z.enum(["a4", "letter"]).default("a4"),
  headingStyle: z.enum(["uppercase", "normal", "underline"]).default("uppercase"),
  overrides: z.object({ headline: z.string().max(200).optional() }).default({}),
});
export type ResumeConfig = z.infer<typeof resumeConfigSchema>;

export function normalizeConfig(raw: unknown): ResumeConfig {
  const parsed = resumeConfigSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : resumeConfigSchema.parse({});
}

export const createResumeSchema = z.object({
  title: z.string().trim().min(1, "Give your resume a name").max(100),
  targetRole: z.string().trim().max(100).default(""),
  templateId: z.enum(templateIds).default("ats-professional"),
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
