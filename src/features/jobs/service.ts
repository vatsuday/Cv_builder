import { db } from "@/lib/db";
import { notFound } from "@/lib/errors";
import { getFullProfile } from "@/features/profile/service";
import { listResumes, getResume } from "@/features/resume/service";
import { buildResumeData } from "@/features/resume/build";
import { normalizeConfig } from "@/features/resume/schemas";
import { analyzeAts, parseJobDescription, type AtsResult, type ParsedJob } from "@/features/ats/analyze";
import { buildSuggestions } from "./suggest";
import type { JobMatchView, MatchInput, ResumeRank } from "./schemas";

export async function matchJob(userId: string, input: MatchInput): Promise<JobMatchView> {
  const [profile, resumes] = await Promise.all([getFullProfile(userId), listResumes(userId)]);
  const parsed = parseJobDescription(input.jobText, input.jobTitle);

  // Profile-wide: everything enabled, default section set.
  const full = buildResumeData(profile, normalizeConfig({}));
  const result = analyzeAts(full, profile, parsed);

  // Rank existing resumes for this job.
  const ranked: ResumeRank[] = [];
  for (const r of resumes.slice(0, 25)) {
    const res = await getResume(userId, r.id);
    const score = analyzeAts(buildResumeData(profile, res.config), profile, parsed).score;
    ranked.push({ id: r.id, title: r.title, score });
  }
  ranked.sort((a, b) => b.score - a.score);

  const suggestions = buildSuggestions(profile, parsed, result);

  const job = await db.jobDescription.create({
    data: { userId, title: parsed.title || input.jobTitle || "Untitled job", company: input.company, url: input.url, content: input.jobText, parsed: JSON.stringify(parsed) },
    select: { id: true, title: true, company: true, url: true },
  });
  const stored = { result, resumes: ranked, ...suggestions };
  const saved = await db.jobMatch.create({ data: { userId, jobId: job.id, score: result.score, result: JSON.stringify(stored) }, select: { id: true, createdAt: true } });
  return { id: saved.id, createdAt: saved.createdAt, score: result.score, job, parsedJob: parsed, ...stored };
}

export async function listMatches(userId: string) {
  return db.jobMatch.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 30, select: { id: true, score: true, createdAt: true, job: { select: { id: true, title: true, company: true } } } });
}

export async function getMatch(userId: string, id: string): Promise<JobMatchView> {
  const row = await db.jobMatch.findFirst({ where: { id, userId }, include: { job: { select: { id: true, title: true, company: true, url: true, parsed: true } } } });
  if (!row) throw notFound("Job match");
  const stored = JSON.parse(row.result) as { result: AtsResult; resumes: ResumeRank[]; skillsToLearn: JobMatchView["skillsToLearn"]; resumeChanges: string[]; profileChanges: string[]; linkedinChanges: string[] };
  return { id: row.id, createdAt: row.createdAt, score: row.score, job: { id: row.job.id, title: row.job.title, company: row.job.company, url: row.job.url }, parsedJob: JSON.parse(row.job.parsed) as ParsedJob, ...stored };
}

export async function deleteMatch(userId: string, id: string) {
  const res = await db.jobMatch.deleteMany({ where: { id, userId } });
  if (res.count === 0) throw notFound("Job match");
}
