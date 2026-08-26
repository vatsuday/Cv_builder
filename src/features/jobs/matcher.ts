import { findSkills } from "@/features/ats/job-parser";
import { contentToText, type ResumeContent } from "@/features/resume/content";
import type { JobListing, MatchedJob } from "./types";

/* Resume ↔ job fit. Pure and deterministic — same dictionary the ATS analyzer uses, so the
   "missing skills" shown here are the ones the Enhancer can help add. */

export interface CandidateProfile {
  /** Canonical skills detected in the resume. */
  skills: string[];
  /** Target role (resume.targetRole, else the header title). */
  role: string;
}

const ROLE_STOP = new Set(["senior", "junior", "lead", "staff", "principal", "intern", "associate", "engineer", "developer", "manager", "specialist", "analyst", "consultant", "the", "and", "with", "for", "of", "in", "ii", "iii", "sr", "jr", "remote"]);

export function profileFromResume(content: ResumeContent, targetRole = ""): CandidateProfile {
  return { skills: findSkills(contentToText(content)), role: (targetRole || content.header.title || "").trim() };
}

/** Meaningful tokens of a role string ("Senior Backend Developer" → ["backend"]). */
export function roleTokens(role: string): string[] {
  return [...new Set(role.toLowerCase().split(/[^a-z0-9+#.]+/).filter((t) => t.length >= 3 && !ROLE_STOP.has(t)))];
}

/** Default search term for the feeds: the role minus seniority noise, or a sensible fallback. */
export function defaultSearch(profile: CandidateProfile): string {
  const tokens = roleTokens(profile.role);
  if (tokens.length) return tokens.slice(0, 3).join(" ");
  return profile.skills[0] ?? "software";
}

export function scoreJob(job: JobListing, profile: CandidateProfile): Omit<MatchedJob, "applied"> {
  const text = `${job.title}\n${job.tags.join(", ")}\n${job.description}`;
  const jobSkills = findSkills(text);
  const mine = new Set(profile.skills.map((s) => s.toLowerCase()));
  const matchedSkills = jobSkills.filter((s) => mine.has(s.toLowerCase()));
  const missingSkills = jobSkills.filter((s) => !mine.has(s.toLowerCase()));

  // Skill fit: share of the job's detected skills the candidate has. The denominator is floored at 3 so a
  // listing that only mentions one generic skill ("Leadership") can't score as a perfect match.
  const skillFit = jobSkills.length ? matchedSkills.length / Math.max(jobSkills.length, 3) : 0.2;
  // Title fit: share of the candidate's role tokens that appear in the job title.
  const tokens = roleTokens(profile.role);
  const titleLower = job.title.toLowerCase();
  const titleHits = tokens.filter((t) => titleLower.includes(t)).length;
  const titleFit = tokens.length ? titleHits / tokens.length : 0.5;
  const titleMatch = tokens.length > 0 && titleHits > 0;

  const score = Math.round(100 * (0.65 * skillFit + 0.35 * titleFit));
  return { ...job, score: Math.max(0, Math.min(100, score)), matchedSkills, missingSkills, titleMatch };
}

export function rankJobs(jobs: JobListing[], profile: CandidateProfile, appliedKeys: Set<string>): MatchedJob[] {
  return jobs
    .map((j) => ({ ...scoreJob(j, profile), applied: appliedKeys.has(j.key) }))
    .sort((a, b) => b.score - a.score || (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
}
