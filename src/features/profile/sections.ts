import { z } from "zod";

// ---------- shared field helpers ----------
const str = (max = 200) => z.string().trim().max(max).default("");
const req = (label: string, max = 200) => z.string().trim().min(1, `${label} is required`).max(max);
const url = z.string().trim().max(500).default("").refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Enter a valid URL starting with http(s)://");
// Dates arrive as "YYYY-MM" (month input) or ISO; stored as Date. Empty -> null.
export const monthDate = z
  .string()
  .trim()
  .nullish()
  .superRefine((v, ctx) => {
    if (v && !/^\d{4}-\d{2}(-\d{2})?/.test(v)) ctx.addIssue({ code: "custom", message: "Use the format YYYY-MM" });
  })
  .transform((v) => (v ? new Date(v.length === 7 ? `${v}-01T00:00:00Z` : v) : null));
export const tags = z.array(z.string().trim().min(1).max(100)).max(30).default([]);

const common = { order: z.number().int().min(0).optional(), enabled: z.boolean().optional() };

const dateRange = <T extends z.ZodRawShape>(shape: T) =>
  z.object({ ...shape, ...common }).refine(
    (d) => {
      const s = (d as { startDate?: Date | null }).startDate;
      const e = (d as { endDate?: Date | null }).endDate;
      return !s || !e || e >= s;
    },
    { message: "End date must be after start date", path: ["endDate"] },
  );

// ---------- per-section schemas ----------
export const educationSchema = dateRange({
  institution: req("Institution"),
  degree: req("Degree"),
  field: str(),
  grade: str(50),
  startDate: monthDate,
  endDate: monthDate,
  current: z.boolean().default(false),
  description: str(2000),
});

export const experienceSchema = dateRange({
  kind: z.enum(["work", "internship"]).default("work"),
  company: req("Company"),
  title: req("Job title"),
  location: str(),
  startDate: monthDate,
  endDate: monthDate,
  current: z.boolean().default(false),
  description: str(3000),
  highlights: tags,
  technologies: tags,
});

export const projectSchema = dateRange({
  name: req("Project name"),
  role: str(),
  description: str(3000),
  highlights: tags,
  technologies: tags,
  url,
  repoUrl: url,
  startDate: monthDate,
  endDate: monthDate,
});

export const skillSchema = z.object({
  name: req("Skill", 100),
  category: z.enum(["technical", "soft", "tool"]).default("technical"),
  level: z.enum(["beginner", "intermediate", "advanced", "expert"]).default("intermediate"),
  years: z.coerce.number().min(0).max(60).nullable().optional(),
  ...common,
});

export const certificationSchema = z.object({
  name: req("Certification name"),
  issuer: str(),
  issueDate: monthDate,
  expiryDate: monthDate,
  credentialId: str(100),
  url,
  ...common,
});

export const achievementSchema = z.object({
  kind: z.enum(["achievement", "award"]).default("achievement"),
  title: req("Title"),
  issuer: str(),
  date: monthDate,
  description: str(2000),
  ...common,
});

export const languageSchema = z.object({
  name: req("Language", 100),
  proficiency: z.enum(["basic", "conversational", "professional", "native"]).default("professional"),
  ...common,
});

export const socialLinkSchema = z.object({
  platform: z.enum(["linkedin", "github", "portfolio", "twitter", "other"]).default("linkedin"),
  url: z.string().trim().min(1, "URL is required").max(500).regex(/^https?:\/\/\S+$/i, "Enter a valid URL starting with http(s)://"),
  ...common,
});

export const volunteerSchema = dateRange({
  organization: req("Organization"),
  role: req("Role"),
  startDate: monthDate,
  endDate: monthDate,
  description: str(2000),
});

export const publicationSchema = z.object({
  title: req("Title", 300),
  publisher: str(),
  date: monthDate,
  url,
  ...common,
});

export const basicsSchema = z.object({
  firstName: str(100),
  lastName: str(100),
  headline: str(200),
  email: z.string().trim().max(254).refine((v) => v === "" || z.string().email().safeParse(v).success, "Enter a valid email"),
  phone: str(30),
  city: str(100),
  country: str(100),
  summary: str(3000),
  objective: str(2000),
  targetRoles: tags,
  targetIndustries: tags,
  interests: tags,
});
export type BasicsInput = z.infer<typeof basicsSchema>;

// ---------- section registry (drives API, repository and UI) ----------
export type FieldType = "text" | "textarea" | "month" | "checkbox" | "select" | "tags" | "number" | "url";
export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  options?: { value: string; label: string }[];
  placeholder?: string;
  hint?: string;
  half?: boolean; // render at half width on wide screens
}
export interface SectionDef {
  key: SectionKey;
  label: string;
  singular: string;
  description: string;
  model: string; // prisma delegate name
  schema: z.ZodTypeAny;
  jsonFields: string[]; // string[] fields stored as JSON text
  fields: FieldDef[];
  titleOf: (item: Record<string, unknown>) => string;
  subtitleOf: (item: Record<string, unknown>) => string;
}

export const SECTION_KEYS = ["educations", "experiences", "projects", "skills", "certifications", "achievements", "languages", "socialLinks", "volunteering", "publications"] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

const s = (v: unknown) => (typeof v === "string" ? v : "");

export const SECTIONS: Record<SectionKey, SectionDef> = {
  educations: {
    key: "educations", label: "Education", singular: "education", description: "Degrees, diplomas and schools.", model: "education", schema: educationSchema, jsonFields: [],
    fields: [
      { name: "institution", label: "Institution", type: "text", half: true },
      { name: "degree", label: "Degree", type: "text", half: true, placeholder: "B.Tech, MSc, Diploma…" },
      { name: "field", label: "Field of study", type: "text", half: true },
      { name: "grade", label: "Grade / CGPA", type: "text", half: true },
      { name: "startDate", label: "Start", type: "month", half: true },
      { name: "endDate", label: "End", type: "month", half: true },
      { name: "current", label: "Currently studying here", type: "checkbox" },
      { name: "description", label: "Notes", type: "textarea", hint: "Relevant coursework, thesis, honors." },
    ],
    titleOf: (i) => `${s(i.degree)}${i.field ? ` in ${s(i.field)}` : ""}`,
    subtitleOf: (i) => s(i.institution),
  },
  experiences: {
    key: "experiences", label: "Experience", singular: "experience", description: "Jobs and internships.", model: "experience", schema: experienceSchema, jsonFields: ["highlights", "technologies"],
    fields: [
      { name: "kind", label: "Type", type: "select", half: true, options: [{ value: "work", label: "Work" }, { value: "internship", label: "Internship" }] },
      { name: "title", label: "Job title", type: "text", half: true },
      { name: "company", label: "Company", type: "text", half: true },
      { name: "location", label: "Location", type: "text", half: true },
      { name: "startDate", label: "Start", type: "month", half: true },
      { name: "endDate", label: "End", type: "month", half: true },
      { name: "current", label: "I currently work here", type: "checkbox" },
      { name: "description", label: "Description", type: "textarea" },
      { name: "highlights", label: "Key achievements", type: "tags", hint: "One per entry. Press Enter to add. Use real, measurable outcomes." },
      { name: "technologies", label: "Technologies", type: "tags" },
    ],
    titleOf: (i) => s(i.title),
    subtitleOf: (i) => `${s(i.company)}${i.kind === "internship" ? " · Internship" : ""}`,
  },
  projects: {
    key: "projects", label: "Projects", singular: "project", description: "Personal, academic and professional projects.", model: "project", schema: projectSchema, jsonFields: ["highlights", "technologies"],
    fields: [
      { name: "name", label: "Project name", type: "text", half: true },
      { name: "role", label: "Your role", type: "text", half: true },
      { name: "description", label: "Description", type: "textarea" },
      { name: "highlights", label: "Highlights", type: "tags" },
      { name: "technologies", label: "Technologies", type: "tags" },
      { name: "url", label: "Live URL", type: "url", half: true },
      { name: "repoUrl", label: "Repository URL", type: "url", half: true },
      { name: "startDate", label: "Start", type: "month", half: true },
      { name: "endDate", label: "End", type: "month", half: true },
    ],
    titleOf: (i) => s(i.name),
    subtitleOf: (i) => s(i.role),
  },
  skills: {
    key: "skills", label: "Skills", singular: "skill", description: "Technical skills, tools and soft skills.", model: "skill", schema: skillSchema, jsonFields: [],
    fields: [
      { name: "name", label: "Skill", type: "text", half: true },
      { name: "category", label: "Category", type: "select", half: true, options: [{ value: "technical", label: "Technical" }, { value: "tool", label: "Tool / Platform" }, { value: "soft", label: "Soft skill" }] },
      { name: "level", label: "Level", type: "select", half: true, options: [{ value: "beginner", label: "Beginner" }, { value: "intermediate", label: "Intermediate" }, { value: "advanced", label: "Advanced" }, { value: "expert", label: "Expert" }] },
      { name: "years", label: "Years of experience", type: "number", half: true },
    ],
    titleOf: (i) => s(i.name),
    subtitleOf: (i) => `${s(i.level)} · ${s(i.category)}`,
  },
  certifications: {
    key: "certifications", label: "Certifications", singular: "certification", description: "Courses and professional certifications.", model: "certification", schema: certificationSchema, jsonFields: [],
    fields: [
      { name: "name", label: "Name", type: "text", half: true },
      { name: "issuer", label: "Issuer", type: "text", half: true },
      { name: "issueDate", label: "Issued", type: "month", half: true },
      { name: "expiryDate", label: "Expires", type: "month", half: true },
      { name: "credentialId", label: "Credential ID", type: "text", half: true },
      { name: "url", label: "Credential URL", type: "url", half: true },
    ],
    titleOf: (i) => s(i.name),
    subtitleOf: (i) => s(i.issuer),
  },
  achievements: {
    key: "achievements", label: "Achievements & Awards", singular: "achievement", description: "Awards, competitions, recognitions.", model: "achievement", schema: achievementSchema, jsonFields: [],
    fields: [
      { name: "kind", label: "Type", type: "select", half: true, options: [{ value: "achievement", label: "Achievement" }, { value: "award", label: "Award" }] },
      { name: "title", label: "Title", type: "text", half: true },
      { name: "issuer", label: "Issued by", type: "text", half: true },
      { name: "date", label: "Date", type: "month", half: true },
      { name: "description", label: "Description", type: "textarea" },
    ],
    titleOf: (i) => s(i.title),
    subtitleOf: (i) => s(i.issuer),
  },
  languages: {
    key: "languages", label: "Languages", singular: "language", description: "Spoken languages.", model: "language", schema: languageSchema, jsonFields: [],
    fields: [
      { name: "name", label: "Language", type: "text", half: true },
      { name: "proficiency", label: "Proficiency", type: "select", half: true, options: [{ value: "basic", label: "Basic" }, { value: "conversational", label: "Conversational" }, { value: "professional", label: "Professional" }, { value: "native", label: "Native" }] },
    ],
    titleOf: (i) => s(i.name),
    subtitleOf: (i) => s(i.proficiency),
  },
  socialLinks: {
    key: "socialLinks", label: "Links", singular: "link", description: "LinkedIn, GitHub, portfolio and other profiles.", model: "socialLink", schema: socialLinkSchema, jsonFields: [],
    fields: [
      { name: "platform", label: "Platform", type: "select", half: true, options: [{ value: "linkedin", label: "LinkedIn" }, { value: "github", label: "GitHub" }, { value: "portfolio", label: "Portfolio" }, { value: "twitter", label: "X / Twitter" }, { value: "other", label: "Other" }] },
      { name: "url", label: "URL", type: "url", half: true },
    ],
    titleOf: (i) => s(i.platform),
    subtitleOf: (i) => s(i.url),
  },
  volunteering: {
    key: "volunteering", label: "Volunteering", singular: "volunteer experience", description: "Community and volunteer work.", model: "volunteer", schema: volunteerSchema, jsonFields: [],
    fields: [
      { name: "organization", label: "Organization", type: "text", half: true },
      { name: "role", label: "Role", type: "text", half: true },
      { name: "startDate", label: "Start", type: "month", half: true },
      { name: "endDate", label: "End", type: "month", half: true },
      { name: "description", label: "Description", type: "textarea" },
    ],
    titleOf: (i) => s(i.role),
    subtitleOf: (i) => s(i.organization),
  },
  publications: {
    key: "publications", label: "Publications", singular: "publication", description: "Papers, articles and talks.", model: "publication", schema: publicationSchema, jsonFields: [],
    fields: [
      { name: "title", label: "Title", type: "text" },
      { name: "publisher", label: "Publisher / Venue", type: "text", half: true },
      { name: "date", label: "Date", type: "month", half: true },
      { name: "url", label: "URL", type: "url" },
    ],
    titleOf: (i) => s(i.title),
    subtitleOf: (i) => s(i.publisher),
  },
};

export function isSectionKey(k: string): k is SectionKey {
  return (SECTION_KEYS as readonly string[]).includes(k);
}

export const reorderSchema = z.object({ ids: z.array(z.string().min(1)).min(1).max(500) });
