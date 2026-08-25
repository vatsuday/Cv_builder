import type { ResumeConfig } from "./schemas";
import type { ResumeContent, ResumeItem as ContentItem } from "./content";

/* Pure: structured resume content -> render-ready ResumeData (used by the PDF/DOCX renderers and ATS text).
   No profile, no DB, no React. */

export type ResumeSectionKey = "summary" | "experience" | "education" | "projects" | "skills" | "certifications" | "achievements" | "languages" | "custom";

export interface RenderItem { id: string; title: string; subtitle: string; dateRange: string; description: string; bullets: string[]; tags: string[]; url?: string }
export interface RenderSection { key: ResumeSectionKey; title: string; items: RenderItem[]; summaryText?: string; inline?: boolean }
export interface ResumeData {
  name: string;
  headline: string;
  contact: string[];
  links: { label: string; url: string }[];
  sections: RenderSection[];
  config: ResumeConfig;
}

export function contentToResumeData(c: ResumeContent, config: ResumeConfig): ResumeData {
  const sections: RenderSection[] = [];
  for (const s of c.sections) {
    const key = (s.type === "custom" ? "custom" : s.type) as ResumeSectionKey;
    if (s.type === "summary" || (s.type === "custom" && s.items.length === 0)) {
      if (s.text.trim()) sections.push({ key, title: s.title, items: [], summaryText: s.text.trim() });
      continue;
    }
    if (s.type === "skills" || s.type === "languages") {
      const tags = s.items.flatMap((i) => (i.tags.length ? i.tags : [i.title].filter(Boolean)));
      if (tags.length) sections.push({ key, title: s.title, inline: true, items: tags.map((t, i) => ({ id: `${s.id}-${i}`, title: t, subtitle: "", dateRange: "", description: "", bullets: [], tags: [] })) });
      continue;
    }
    const items: RenderItem[] = s.items.map((i: ContentItem) => ({ id: i.id, title: i.title, subtitle: [i.subtitle, i.location].filter(Boolean).join(" · "), dateRange: i.dateRange, description: i.description, bullets: i.bullets, tags: i.tags }));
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

export function resumeToPlainText(d: ResumeData): string {
  const out: string[] = [d.name, d.headline, ...d.contact, ...d.links.map((l) => l.url)];
  for (const s of d.sections) {
    out.push(s.title.toUpperCase());
    if (s.summaryText) out.push(s.summaryText);
    if (s.inline) out.push(s.items.map((i) => i.title).join(", "));
    else for (const i of s.items) out.push([i.title, i.subtitle, i.dateRange].filter(Boolean).join(" | "), i.description, ...i.bullets.map((b) => `- ${b}`), i.tags.join(", "));
  }
  return out.filter(Boolean).join("\n");
}
