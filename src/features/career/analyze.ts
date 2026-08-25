import type { FullProfile } from "@/features/profile/readiness";
import { findSkills } from "@/features/ats/analyze";
import type { RoleConfig } from "./roles";

/* Pure skill-gap analysis for a target role (or a job's parsed skills). */

export interface GapItem { name: string; priority: "high" | "medium" | "low"; reason: string }
export interface GapAnalysis {
  role: string;
  have: string[];
  gaps: GapItem[];
  coverage: number; // % of required skills present
  roadmap: { step: number; skill: string; why: string; proveIt: string }[];
  projectIdeas: string[];
}

export function profileSkillSet(p: FullProfile): Set<string> {
  const on = <T extends Record<string, unknown>>(xs: T[]) => xs.filter((x) => x.enabled !== false);
  const text = [
    ...on(p.sections.skills).map((s) => String(s.name)),
    ...on(p.sections.experiences).flatMap((e) => (e.technologies as string[]) ?? []),
    ...on(p.sections.projects).flatMap((e) => (e.technologies as string[]) ?? []),
  ].join("\n");
  return new Set(findSkills(text));
}

export function analyzeGap(p: FullProfile, role: Pick<RoleConfig, "title" | "required" | "preferred" | "projectIdeas">): GapAnalysis {
  const have = profileSkillSet(p);
  const haveList = [...role.required, ...role.preferred].filter((s) => have.has(s));
  const gaps: GapItem[] = [];
  for (const s of role.required) if (!have.has(s)) gaps.push({ name: s, priority: "high", reason: `Listed as required for ${role.title} roles.` });
  for (const s of role.preferred) if (!have.has(s)) gaps.push({ name: s, priority: haveList.length >= role.required.length * 0.7 ? "medium" : "low", reason: `Commonly preferred for ${role.title} roles.` });
  const coverage = role.required.length ? Math.round((role.required.filter((s) => have.has(s)).length / role.required.length) * 100) : 100;

  // Roadmap: required first, then preferred; 6 steps max, each with a way to prove it (no fake claims).
  const roadmap = gaps.slice(0, 6).map((g, i) => ({
    step: i + 1,
    skill: g.name,
    why: g.reason,
    proveIt: `Build a small project or feature that genuinely uses ${g.name}, then add it to your profile with the project attached.`,
  }));
  const projectIdeas = gaps.length ? role.projectIdeas : ["You cover the core skills. Deepen one area: write a technical post or contribute to an open-source project you actually use."];
  return { role: role.title, have: haveList, gaps, coverage, roadmap, projectIdeas };
}
