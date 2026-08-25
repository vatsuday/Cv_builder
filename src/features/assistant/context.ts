import type { FullProfile } from "@/features/profile/readiness";
import { fmtMonth } from "@/features/resume/build";
import { estimateTokens } from "@/lib/ai/provider";

/* Builds the minimal profile context sent to the model.
   Deliberately excludes email, phone, and any URLs — the model doesn't need them. */

const MAX_TOKENS = 2500;
const s = (v: unknown) => (typeof v === "string" ? v : "");
const arr = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);

export function buildProfileContext(p: FullProfile): string {
  const b = p.basics;
  const on = <T extends Record<string, unknown>>(xs: T[]) => xs.filter((x) => x.enabled !== false);
  const lines: string[] = [
    `Name: ${[b.firstName, b.lastName].filter(Boolean).join(" ") || "(not set)"}`,
    `Headline: ${b.headline || "(not set)"}`,
    `Location: ${[b.city, b.country].filter(Boolean).join(", ") || "(not set)"}`,
    `Target roles: ${b.targetRoles.join(", ") || "(not set)"}`,
    `Summary: ${b.summary || "(not set)"}`,
    `Skills: ${on(p.sections.skills).map((x) => s(x.name)).join(", ") || "(none listed)"}`,
  ];
  const exps = on(p.sections.experiences);
  if (exps.length) {
    lines.push("Experience:");
    for (const e of exps) lines.push(`- ${s(e.title)} at ${s(e.company)}${e.kind === "internship" ? " (internship)" : ""} (${fmtMonth(e.startDate)} – ${e.current ? "present" : fmtMonth(e.endDate)}); tech: ${arr(e.technologies).join(", ") || "n/a"}; highlights: ${arr(e.highlights).join(" | ") || "none"}`);
  }
  const projects = on(p.sections.projects);
  if (projects.length) {
    lines.push("Projects:");
    for (const x of projects) lines.push(`- ${s(x.name)}: ${s(x.description).slice(0, 200)}; tech: ${arr(x.technologies).join(", ") || "n/a"}`);
  }
  const edu = on(p.sections.educations);
  if (edu.length) lines.push(`Education: ${edu.map((e) => `${s(e.degree)}${e.field ? ` in ${s(e.field)}` : ""}, ${s(e.institution)}`).join("; ")}`);
  const certs = on(p.sections.certifications);
  if (certs.length) lines.push(`Certifications: ${certs.map((c) => s(c.name)).join(", ")}`);
  const ach = on(p.sections.achievements);
  if (ach.length) lines.push(`Achievements: ${ach.map((a) => s(a.title)).join(", ")}`);

  // Trim from the bottom until within budget (keeps identity + skills first).
  let out = lines.join("\n");
  while (estimateTokens(out) > MAX_TOKENS && lines.length > 6) { lines.pop(); out = lines.join("\n"); }
  return out;
}

/** Trim a pasted document (resume text / job description) to a token budget. */
export function trimDocument(text: string, maxTokens = 3000): string {
  const max = maxTokens * 4;
  return text.length > max ? `${text.slice(0, max)}\n[…truncated]` : text;
}
