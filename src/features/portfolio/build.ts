import type { FullProfile } from "@/features/profile/readiness";
import { fmtMonth } from "@/features/resume/build";
import type { PortfolioConfig, PortfolioSection } from "./schemas";

/* Pure: profile + config -> public-safe portfolio data. Contact details only when explicitly allowed. */

export interface PortfolioData {
  name: string;
  headline: string;
  tagline: string;
  location: string;
  summary: string;
  email: string | null;
  phone: string | null;
  links: { platform: string; url: string }[];
  skills: { name: string; category: string }[];
  experience: { title: string; company: string; range: string; description: string; highlights: string[]; technologies: string[] }[];
  projects: { name: string; role: string; description: string; technologies: string[]; url: string; repoUrl: string }[];
  certifications: { name: string; issuer: string; date: string }[];
  achievements: { title: string; issuer: string; date: string }[];
  sections: PortfolioSection[];
  accent: string;
}

const s = (v: unknown) => (typeof v === "string" ? v : "");
const arr = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);

export function buildPortfolioData(p: FullProfile, cfg: PortfolioConfig): PortfolioData {
  const on = <T extends Record<string, unknown>>(xs: T[]) => xs.filter((x) => x.enabled !== false);
  const b = p.basics;
  const data: PortfolioData = {
    name: [b.firstName, b.lastName].filter(Boolean).join(" ").trim() || "Your Name",
    headline: b.headline,
    tagline: cfg.tagline,
    location: [b.city, b.country].filter(Boolean).join(", "),
    summary: b.summary,
    email: cfg.showEmail && b.email ? b.email : null,
    phone: cfg.showPhone && b.phone ? b.phone : null,
    links: on(p.sections.socialLinks).map((l) => ({ platform: s(l.platform), url: s(l.url) })),
    skills: on(p.sections.skills).map((x) => ({ name: s(x.name), category: s(x.category) })),
    experience: on(p.sections.experiences).map((e) => ({ title: s(e.title), company: s(e.company), range: `${fmtMonth(e.startDate)}${e.startDate ? " – " : ""}${e.current ? "Present" : fmtMonth(e.endDate)}`, description: s(e.description), highlights: arr(e.highlights), technologies: arr(e.technologies) })),
    projects: on(p.sections.projects).map((x) => ({ name: s(x.name), role: s(x.role), description: s(x.description), technologies: arr(x.technologies), url: s(x.url), repoUrl: s(x.repoUrl) })),
    certifications: on(p.sections.certifications).map((c) => ({ name: s(c.name), issuer: s(c.issuer), date: fmtMonth(c.issueDate) })),
    achievements: on(p.sections.achievements).map((a) => ({ title: s(a.title), issuer: s(a.issuer), date: fmtMonth(a.date) })),
    sections: [],
    accent: cfg.accent,
  };
  const has: Record<PortfolioSection, boolean> = {
    about: Boolean(data.summary), skills: data.skills.length > 0, experience: data.experience.length > 0, projects: data.projects.length > 0,
    certifications: data.certifications.length > 0, achievements: data.achievements.length > 0, contact: Boolean(data.email || data.phone || data.links.length),
  };
  data.sections = (Object.keys(has) as PortfolioSection[]).filter((k) => cfg.sections[k] !== false && has[k]);
  return data;
}
