import { z } from "zod";
import { contentSchema } from "./content";

export const TEMPLATE_CATEGORIES = ["ATS", "Professional", "Modern", "Tech", "Executive", "Minimal", "Creative"] as const;
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

export const TEMPLATES = [
  // ATS
  { id: "ats-professional", name: "ATS Professional", category: "ATS", ats: true, description: "The baseline: stacked header, ruled sections, dates on the right.", recommended: "Most roles and applications." },
  { id: "ats-classic", name: "ATS Classic", category: "ATS", ats: true, description: "Centered serif letterhead over ruled uppercase sections.", recommended: "Conservative industries." },
  { id: "ats-modern", name: "ATS Modern", category: "ATS", ats: true, description: "Split header — name left, contact block right — with accent rules.", recommended: "Modern companies that still screen with ATS." },
  // Minimal
  { id: "ats-minimal", name: "ATS Minimal", category: "Minimal", ats: true, description: "No dividers at all: tracked caps labels and whitespace structure.", recommended: "When in doubt." },
  { id: "minimalist", name: "Minimalist", category: "Minimal", ats: true, description: "Large name, sentence-case headings, dates inline — zero chrome.", recommended: "Design-aware teams and startups." },
  // Executive
  { id: "ats-executive", name: "ATS Executive", category: "Executive", ats: true, description: "Centered serif with double-ruled section dividers.", recommended: "Senior / leadership positions." },
  { id: "leadership", name: "Leadership", category: "Executive", ats: true, description: "Employer-first entries under heavy rules; spaced uppercase name.", recommended: "Directors, VPs and heads of function." },
  // Professional / Corporate
  { id: "experienced-professional", name: "Experienced Professional", category: "Professional", ats: true, description: "Dense serif with inline dates — maximum room for a long career.", recommended: "15+ years fitting two pages." },
  { id: "corporate", name: "Corporate", category: "Professional", ats: true, description: "Formal serif, contact details stacked line by line, heavy rules.", recommended: "Enterprise and client-facing roles." },
  { id: "modern-corporate", name: "Modern Corporate", category: "Professional", ats: true, description: "Split header with shaded heading bands.", recommended: "Consulting and corporate tech." },
  { id: "finance", name: "Finance", category: "Professional", ats: true, description: "Date gutter on the left of every entry — the banker's CV grid.", recommended: "Finance, audit, legal." },
  { id: "academic", name: "Academic", category: "Professional", ats: true, description: "Centered serif, date-gutter entries, education shown first.", recommended: "Academia, research, teaching." },
  // Tech
  { id: "developer-tech", name: "Developer / Tech", category: "Tech", ats: true, description: "Accent-ruled headings with skills as bordered chips.", recommended: "Software / tech roles." },
  { id: "software-engineer", name: "Software Engineer", category: "Tech", ats: true, description: "Two-column: skills and education sidebar beside the career story.", recommended: "Engineers applying to product companies." },
  { id: "tech-mono", name: "Tech Mono", category: "Tech", ats: true, description: "Monospace headings over a clean sans body; no decoration.", recommended: "A terminal feel that still parses." },
  // Modern
  { id: "startup", name: "Startup", category: "Modern", ats: true, description: "Tinted header band; skills surface right after the summary.", recommended: "Early-stage companies, generalist roles." },
  { id: "marketing", name: "Marketing", category: "Modern", ats: true, description: "Two-column mirror: story left, skills sidebar right.", recommended: "Marketing, product, operations." },
  { id: "fresh-graduate", name: "Fresh Graduate", category: "Modern", ats: true, description: "Education and projects displayed before experience.", recommended: "Students and first jobs." },
  // Creative
  { id: "creative-professional", name: "Creative Professional", category: "Creative", ats: false, description: "Accent stroke and side-bar headings. Human-first.", recommended: "Design-adjacent roles where humans read first." },
  { id: "creative-bold", name: "Creative Bold", category: "Creative", ats: false, description: "Big banded header, boxed headings, chip skills. Human-first.", recommended: "Portfolio-led applications." },
] as const satisfies readonly { id: string; name: string; category: TemplateCategory; ats: boolean; description: string; recommended: string }[];
export type TemplateId = (typeof TEMPLATES)[number]["id"];

/** Resumes saved under a retired/renamed template id render as this instead of crashing. */
export const FALLBACK_TEMPLATE: TemplateId = "ats-professional";
/** Old id -> new id, so existing resumes keep (roughly) their look after the redesign. */
export const LEGACY_TEMPLATE_IDS: Record<string, TemplateId> = {
  "ats-compact": "experienced-professional",
  "professional-classic": "experienced-professional",
  "corporate-formal": "corporate",
  "corporate-blue": "modern-corporate",
  "executive-modern": "leadership",
  "classic-elegant": "academic",
  "modern-tech": "developer-tech",
  "engineer-pro": "software-engineer",
  "modern-clean": "minimalist",
  "modern-accent": "marketing",
  "modern-two-tone": "startup",
};
export function resolveTemplateId(raw: string): TemplateId {
  if (TEMPLATES.some((t) => t.id === raw)) return raw as TemplateId;
  return LEGACY_TEMPLATE_IDS[raw] ?? FALLBACK_TEMPLATE;
}
const templateIds = TEMPLATES.map((t) => t.id) as [TemplateId, ...TemplateId[]];
export const isAtsTemplate = (id: string) => TEMPLATES.find((t) => t.id === resolveTemplateId(id))?.ats ?? false;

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
