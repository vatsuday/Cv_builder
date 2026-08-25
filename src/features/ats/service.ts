import { db } from "@/lib/db";
import { notFound } from "@/lib/errors";
import { getFullProfile } from "@/features/profile/service";
import { getResumeData } from "@/features/resume/service";
import { analyzeAts, parseJobDescription, type AtsResult, type ParsedJob } from "./analyze";

import { analyzeSchema, type AnalyzeInput, type AtsAnalysisView } from "./schemas";
export { analyzeSchema, type AnalyzeInput, type AtsAnalysisView };

export async function runAnalysis(userId: string, input: AnalyzeInput): Promise<AtsAnalysisView> {
  const [{ resume, data }, profile] = await Promise.all([getResumeData(userId, input.resumeId), getFullProfile(userId)]);
  const parsed = parseJobDescription(input.jobText, input.jobTitle);
  const result = analyzeAts(data, profile, parsed);

  const job = await db.jobDescription.create({
    data: { userId, title: parsed.title || input.jobTitle || "Untitled job", company: input.company, content: input.jobText, parsed: JSON.stringify(parsed) },
    select: { id: true, title: true, company: true },
  });
  const saved = await db.atsAnalysis.create({
    data: { userId, resumeId: resume.id, jobId: job.id, score: result.score, breakdown: JSON.stringify(result.breakdown), recommendations: JSON.stringify(result) },
    select: { id: true, createdAt: true },
  });
  return { id: saved.id, createdAt: saved.createdAt, score: result.score, resume: { id: resume.id, title: resume.title }, job, result, parsedJob: parsed };
}

export async function listAnalyses(userId: string) {
  const rows = await db.atsAnalysis.findMany({
    where: { userId }, orderBy: { createdAt: "desc" }, take: 30,
    select: { id: true, score: true, createdAt: true, resume: { select: { id: true, title: true } }, job: { select: { id: true, title: true, company: true } } },
  });
  return rows;
}

export async function getAnalysis(userId: string, id: string): Promise<AtsAnalysisView> {
  const row = await db.atsAnalysis.findFirst({
    where: { id, userId },
    include: { resume: { select: { id: true, title: true } }, job: { select: { id: true, title: true, company: true, parsed: true } } },
  });
  if (!row) throw notFound("Analysis");
  const result = JSON.parse(row.recommendations) as AtsResult;
  const parsedJob = row.job ? (JSON.parse(row.job.parsed) as ParsedJob) : { title: "", skills: [], requiredSkills: [], keywords: [], yearsRequired: null, degrees: [], certifications: [] };
  return { id: row.id, createdAt: row.createdAt, score: row.score, resume: row.resume, job: row.job ? { id: row.job.id, title: row.job.title, company: row.job.company } : null, result, parsedJob };
}

export async function deleteAnalysis(userId: string, id: string) {
  const res = await db.atsAnalysis.deleteMany({ where: { id, userId } });
  if (res.count === 0) throw notFound("Analysis");
}
