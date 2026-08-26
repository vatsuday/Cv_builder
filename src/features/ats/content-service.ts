import { z } from "zod";
import { db } from "@/lib/db";
import { getResume } from "@/features/resume/service";
import { parseContent } from "@/features/resume/content";
import { parseJobDescription, type ParsedJob } from "./job-parser";
import { analyzeContent, type ContentAnalysis } from "./analyze-content";

export const analyzeRequestSchema = z.object({
  jobText: z.string().trim().max(20_000).optional(),
  jobTitle: z.string().trim().max(150).optional(),
  company: z.string().trim().max(150).optional(),
}).refine((v) => !v.jobText || v.jobText.length >= 80, { message: "Paste the full job description (at least 80 characters)", path: ["jobText"] });
export type AnalyzeRequest = z.infer<typeof analyzeRequestSchema>;

export interface AnalysisView { id: string; createdAt: string; resumeId: string; job: { id: string; title: string; company: string } | null; analysis: ContentAnalysis }

/** Run analysis on the resume's current content, optionally against a job description; persist it. */
export async function runContentAnalysis(userId: string, resumeId: string, req: AnalyzeRequest = {}): Promise<AnalysisView> {
  const resume = await getResume(userId, resumeId);
  let job: { id: string; title: string; company: string } | null = null;
  let parsed: ParsedJob | null = null;
  if (req.jobText) {
    parsed = parseJobDescription(req.jobText, req.jobTitle ?? "");
    job = await db.jobDescription.create({ data: { userId, title: parsed.title || req.jobTitle || "Untitled job", company: req.company ?? "", content: req.jobText, parsed: JSON.stringify(parsed) }, select: { id: true, title: true, company: true } });
  }
  const analysis = analyzeContent(resume.content, parsed);
  const row = await db.atsAnalysis.create({ data: { userId, resumeId, jobId: job?.id ?? null, score: analysis.score, breakdown: JSON.stringify(analysis.breakdown), recommendations: JSON.stringify(analysis) }, select: { id: true, createdAt: true } });
  return { id: row.id, createdAt: row.createdAt.toISOString(), resumeId, job, analysis };
}

/** Latest stored analysis, re-computed live if the content changed since (cheap, pure). */
export async function latestAnalysis(userId: string, resumeId: string): Promise<AnalysisView | null> {
  const row = await db.atsAnalysis.findFirst({ where: { userId, resumeId }, orderBy: { createdAt: "desc" }, include: { job: { select: { id: true, title: true, company: true, parsed: true } }, resume: { select: { content: true, updatedAt: true } } } });
  if (!row) return null;
  const stale = row.resume.updatedAt > row.createdAt;
  const parsed = row.job ? (JSON.parse(row.job.parsed || "null") as ParsedJob | null) : null;
  const analysis = stale ? analyzeContent(parseContent(row.resume.content), parsed) : (JSON.parse(row.recommendations) as ContentAnalysis);
  return { id: row.id, createdAt: row.createdAt.toISOString(), resumeId, job: row.job ? { id: row.job.id, title: row.job.title, company: row.job.company } : null, analysis };
}

export interface ScorePoint { score: number; createdAt: string; jobTitle: string | null }

/** Chronological score history for the sparkline (oldest first, capped). */
export async function analysisHistory(userId: string, resumeId: string, limit = 12): Promise<ScorePoint[]> {
  const rows = await db.atsAnalysis.findMany({
    where: { userId, resumeId }, orderBy: { createdAt: "desc" }, take: limit,
    select: { score: true, createdAt: true, job: { select: { title: true } } },
  });
  return rows.reverse().map((r) => ({ score: r.score, createdAt: r.createdAt.toISOString(), jobTitle: r.job?.title ?? null }));
}

/** Score only (used for before/after comparisons). */
export function quickScore(contentRaw: unknown, parsed: ParsedJob | null = null): number {
  return analyzeContent(parseContent(contentRaw), parsed).score;
}
