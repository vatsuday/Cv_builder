import { db } from "@/lib/db";
import { notFound } from "@/lib/errors";
import { getResume, listResumes } from "@/features/resume/service";
import { fetchJobs } from "./providers";
import { defaultSearch, profileFromResume, rankJobs, type CandidateProfile } from "./matcher";
import type { CreateApplicationInput, JobsQuery, UpdateApplicationInput } from "./schemas";
import type { MatchedJob } from "./types";

export interface JobsView {
  resumeId: string | null;
  profile: CandidateProfile;
  search: string;
  location: string;
  sources: Record<string, "ok" | "error">;
  jobs: MatchedJob[];
}

/** Ranked listings for one of the user's resumes (defaults to the most recent). */
export async function findJobsForUser(userId: string, q: JobsQuery): Promise<JobsView> {
  let resumeId = q.resumeId ?? null;
  if (!resumeId) resumeId = (await listResumes(userId))[0]?.id ?? null;

  const profile: CandidateProfile = resumeId
    ? await getResume(userId, resumeId).then((r) => profileFromResume(r.content, r.targetRole))
    : { skills: [], role: "" };

  const search = q.q?.trim() || defaultSearch(profile);
  const location = q.location?.trim() ?? "";
  const [{ jobs, sources }, applied] = await Promise.all([
    fetchJobs({ search, location }),
    db.jobApplication.findMany({ where: { userId }, select: { source: true, externalId: true } }),
  ]);
  const appliedKeys = new Set(applied.map((a) => `${a.source}:${a.externalId}`));
  return { resumeId, profile, search, location, sources, jobs: rankJobs(jobs, profile, appliedKeys) };
}

const appSelect = { id: true, resumeId: true, source: true, externalId: true, title: true, company: true, location: true, url: true, matchScore: true, status: true, notes: true, createdAt: true, updatedAt: true } as const;

export async function listApplications(userId: string) {
  return db.jobApplication.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, select: appSelect });
}

/** Idempotent: applying twice to the same listing returns the existing row. */
export async function recordApplication(userId: string, input: CreateApplicationInput) {
  if (input.resumeId) await getResume(userId, input.resumeId); // ownership check
  const where = { userId_source_externalId: { userId, source: input.source, externalId: input.externalId } };
  const existing = await db.jobApplication.findUnique({ where, select: appSelect });
  if (existing) return { application: existing, created: false };
  const application = await db.jobApplication.create({
    data: { userId, resumeId: input.resumeId ?? null, source: input.source, externalId: input.externalId, title: input.title, company: input.company, location: input.location, url: input.url, matchScore: input.matchScore },
    select: appSelect,
  });
  await db.auditLog.create({ data: { userId, action: "job.apply", entity: "JobApplication", entityId: application.id, meta: JSON.stringify({ source: input.source, title: input.title }) } });
  return { application, created: true };
}

export async function updateApplication(userId: string, id: string, input: UpdateApplicationInput) {
  const existing = await db.jobApplication.findFirst({ where: { id, userId }, select: { id: true } });
  if (!existing) throw notFound("Application");
  return db.jobApplication.update({ where: { id }, data: input, select: appSelect });
}

export async function deleteApplication(userId: string, id: string) {
  const existing = await db.jobApplication.findFirst({ where: { id, userId }, select: { id: true } });
  if (!existing) throw notFound("Application");
  await db.jobApplication.delete({ where: { id } });
}
