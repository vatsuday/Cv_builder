import type { SectionKey } from "./sections";
import type { BasicsInput } from "./sections";

export interface FullProfile {
  basics: BasicsInput & { id: string; updatedAt: Date };
  sections: Record<SectionKey, Record<string, unknown>[]>;
}

export interface ReadinessCheck { key: string; label: string; done: boolean; weight: number; href: string; action: string }
export interface Readiness { score: number; checks: ReadinessCheck[]; next: ReadinessCheck[] }

/** Profile completeness score (0-100). Pure function: easy to unit test. */
export function computeReadiness(p: FullProfile): Readiness {
  const b = p.basics;
  const s = p.sections;
  const enabled = (k: SectionKey) => s[k].filter((i) => i.enabled !== false);
  const hasMeasurable = enabled("experiences").some((e) => (e.highlights as string[]).some((h) => /\d/.test(h)));
  const projectsWithTech = enabled("projects").filter((x) => (x.technologies as string[]).length > 0).length;

  const checks: ReadinessCheck[] = [
    { key: "name", label: "Name and headline", done: Boolean(b.firstName && b.headline), weight: 10, href: "/profile#basics", action: "Add your name and a professional headline" },
    { key: "contact", label: "Contact details", done: Boolean(b.email && b.phone), weight: 5, href: "/profile#basics", action: "Add email and phone so recruiters can reach you" },
    { key: "summary", label: "Professional summary", done: b.summary.length >= 80, weight: 10, href: "/profile#basics", action: "Write a 2-3 sentence professional summary" },
    { key: "targets", label: "Target roles", done: b.targetRoles.length > 0, weight: 5, href: "/profile#basics", action: "Add at least one target role" },
    { key: "education", label: "Education", done: enabled("educations").length > 0, weight: 10, href: "/profile#educations", action: "Add your education" },
    { key: "experience", label: "Experience or internship", done: enabled("experiences").length > 0, weight: 15, href: "/profile#experiences", action: "Add work experience or an internship" },
    { key: "measurable", label: "Measurable achievements", done: hasMeasurable, weight: 10, href: "/profile#experiences", action: "Add a measurable result to an experience (only if you have a real number)" },
    { key: "projects", label: "Projects with technologies", done: projectsWithTech >= 2, weight: 15, href: "/profile#projects", action: "Add at least two projects with the technologies used" },
    { key: "skills", label: "Skills (5+)", done: enabled("skills").length >= 5, weight: 10, href: "/profile#skills", action: "List at least five skills you genuinely have" },
    { key: "links", label: "LinkedIn or GitHub link", done: enabled("socialLinks").some((l) => ["linkedin", "github"].includes(l.platform as string)), weight: 5, href: "/profile#socialLinks", action: "Add your LinkedIn or GitHub profile link" },
    { key: "certs", label: "Certifications", done: enabled("certifications").length > 0, weight: 5, href: "/profile#certifications", action: "Add certifications if you have any" },
  ];
  const total = checks.reduce((a, c) => a + c.weight, 0);
  const got = checks.filter((c) => c.done).reduce((a, c) => a + c.weight, 0);
  const next = checks.filter((c) => !c.done).sort((a, b2) => b2.weight - a.weight).slice(0, 5);
  return { score: Math.round((got / total) * 100), checks, next };
}
