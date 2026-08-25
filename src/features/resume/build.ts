import type { FullProfile } from "@/features/profile/readiness";
import { SECTIONS, type SectionKey } from "@/features/profile/sections";
import type { ResumeConfig, ResumeSectionKey } from "./schemas";
import type { ResumeContent } from "./content";

/* Pure: profile + config -> render-ready ResumeData. No DB, no React. */

export interface ResumeItem {
  id: string;
  title: string;
  subtitle: string;
  dateRange: string;
  description: string;
  bullets: string[];
  tags: string[];
  url?: string;
}
export interface ResumeSection { key: ResumeSectionKey; title: string; items: ResumeItem[]; summaryText?: string }
export interface ResumeData {
  name: string;
  headline: string;
  contact: string[];
  links: { label: string; url: string }[];
  sections: ResumeSection[];
  config: ResumeConfig;
}

export function fmtMonth(d: unknown): string {
  if (!d) return "";
  const date = new Date(d as string);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en", { month: "short", year: "numeric", timeZone: "UTC" });
}

function range(i: Record<string, unknown>): string {
  const start = fmtMonth(i.startDate ?? i.issueDate ?? i.date);
  const end = i.current ? "Present" : fmtMonth(i.endDate ?? i.expiryDate);
  if (start && end) return `${start} – ${end}`;
  return start || end;
}

const str = (v: unknown) => (typeof v === "string" ? v : "");
const arr = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);

function toItem(key: SectionKey, i: Record<string, unknown>): ResumeItem {
  const def = SECTIONS[key];
  const base: ResumeItem = { id: str(i.id), title: def.titleOf(i), subtitle: def.subtitleOf(i), dateRange: range(i), description: str(i.description), bullets: arr(i.highlights), tags: arr(i.technologies) };
  switch (key) {
    case "educations":
      return { ...base, subtitle: [str(i.institution), str(i.grade) && `Grade: ${str(i.grade)}`].filter(Boolean).join(" · ") };
    case "experiences":
      return { ...base, subtitle: [str(i.company), str(i.location)].filter(Boolean).join(" · ") + (i.kind === "internship" ? " (Internship)" : "") };
    case "projects":
      return { ...base, url: str(i.url) || str(i.repoUrl) };
    case "certifications":
      return { ...base, subtitle: [str(i.issuer), str(i.credentialId) && `ID: ${str(i.credentialId)}`].filter(Boolean).join(" · "), url: str(i.url) };
    case "skills":
      return { ...base, subtitle: "", dateRange: "" };
    case "publications":
      return { ...base, url: str(i.url) };
    default:
      return base;
  }
}

const TITLES: Record<ResumeSectionKey, string> = {
  summary: "Summary", experiences: "Experience", projects: "Projects", skills: "Skills", educations: "Education",
  certifications: "Certifications", achievements: "Achievements & Awards", publications: "Publications",
  volunteering: "Volunteering", languages: "Languages", socialLinks: "Links",
};

export function buildResumeData(profile: FullProfile, config: ResumeConfig): ResumeData {
  const b = profile.basics;
  const excluded = new Set(config.excludedItemIds);
  const enabledItems = (k: SectionKey) => profile.sections[k].filter((i) => i.enabled !== false && !excluded.has(str(i.id)));

  const links = enabledItems("socialLinks").map((l) => ({ label: str(l.platform), url: str(l.url) }));
  const sections: ResumeSection[] = [];
  for (const s of config.sections) {
    if (!s.enabled) continue;
    const key = s.key;
    if (key === "summary") {
      const text = (config.overrides.summary ?? b.summary).trim();
      if (text) sections.push({ key: "summary", title: TITLES.summary, items: [], summaryText: text });
      continue;
    }
    if (key === "socialLinks") continue; // rendered in the header
    const items = enabledItems(key).map((i) => toItem(key, i));
    if (items.length) sections.push({ key, title: TITLES[key], items });
  }

  return {
    name: [b.firstName, b.lastName].filter(Boolean).join(" ").trim(),
    headline: (config.overrides.headline ?? b.headline).trim(),
    contact: [b.email, b.phone, [b.city, b.country].filter(Boolean).join(", ")].filter(Boolean),
    links,
    sections,
    config,
  };
}

/** Render-ready data from the resume's own structured content (upload/editor path). */
export function contentToResumeData(c: ResumeContent, config: ResumeConfig): ResumeData {
  const typeToKey: Record<string, ResumeSectionKey> = { summary: "summary", experience: "experiences", education: "educations", projects: "projects", skills: "skills", certifications: "certifications", achievements: "achievements", languages: "languages", custom: "volunteering" };
  const sections: ResumeSection[] = [];
  for (const s of c.sections) {
    const key = typeToKey[s.type] ?? "volunteering";
    if (s.type === "summary" || (s.type === "custom" && s.items.length === 0)) {
      if (s.text.trim()) sections.push({ key, title: s.title, items: [], summaryText: s.text.trim() });
      continue;
    }
    if (s.type === "skills" || s.type === "languages") {
      const tags = s.items.flatMap((i) => (i.tags.length ? i.tags : [i.title].filter(Boolean)));
      if (tags.length) sections.push({ key, title: s.title, items: tags.map((t, i) => ({ id: `${s.id}-${i}`, title: t, subtitle: "", dateRange: "", description: "", bullets: [], tags: [] })) });
      continue;
    }
    const items: ResumeItem[] = s.items.map((i) => ({ id: i.id, title: i.title, subtitle: [i.subtitle, i.location].filter(Boolean).join(" · "), dateRange: i.dateRange, description: i.description, bullets: i.bullets, tags: i.tags }));
    if (items.length) sections.push({ key, title: s.title, items });
  }
  const h = c.header;
  return {
    name: h.name,
    headline: config.overrides.headline ?? h.title,
    contact: [h.email, h.phone, h.location].filter(Boolean),
    links: h.links.map((url) => ({ label: url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0], url: /^https?:/i.test(url) ? url : `https://${url}` })),
    sections,
    config,
  };
}

/** Flat text used by ATS analysis and tests. */
export function resumeToPlainText(d: ResumeData): string {
  const out: string[] = [d.name, d.headline, ...d.contact, ...d.links.map((l) => l.url)];
  for (const s of d.sections) {
    out.push(s.title.toUpperCase());
    if (s.summaryText) out.push(s.summaryText);
    for (const i of s.items) out.push([i.title, i.subtitle, i.dateRange].filter(Boolean).join(" | "), i.description, ...i.bullets.map((x) => `- ${x}`), i.tags.join(", "));
  }
  return out.filter(Boolean).join("\n");
}
