import { db } from "@/lib/db";
import { notFound } from "@/lib/errors";
import type { ApplicationInput, ApplicationView, StatusId } from "./schemas";
import { computeStats } from "./stats";

const include = { resume: { select: { id: true, title: true } }, coverLetter: { select: { id: true, title: true } } } as const;
type Row = { id: string; company: string; role: string; jobUrl: string; status: string; appliedAt: Date | null; interviewAt: Date | null; notes: string; createdAt: Date; updatedAt: Date; resume: { id: string; title: string } | null; coverLetter: { id: string; title: string } | null };

const view = (r: Row): ApplicationView => ({
  id: r.id, company: r.company, role: r.role, jobUrl: r.jobUrl, status: r.status as StatusId, appliedAt: r.appliedAt?.toISOString() ?? null, interviewAt: r.interviewAt?.toISOString() ?? null,
  notes: r.notes, resume: r.resume, coverLetter: r.coverLetter, createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt.toISOString(),
});

export async function listApplications(userId: string) {
  const rows = await db.application.findMany({ where: { userId }, orderBy: { updatedAt: "desc" }, include });
  const items = rows.map(view);
  return { items, stats: computeStats(items) };
}

/** Only link resumes/cover letters the user owns. */
async function checkLinks(userId: string, input: Partial<Pick<ApplicationInput, "resumeId" | "coverLetterId">>) {
  if (input.resumeId && !(await db.resume.findFirst({ where: { id: input.resumeId, userId }, select: { id: true } }))) throw notFound("Resume");
  if (input.coverLetterId && !(await db.coverLetter.findFirst({ where: { id: input.coverLetterId, userId }, select: { id: true } }))) throw notFound("Cover letter");
}

export async function createApplication(userId: string, input: ApplicationInput) {
  await checkLinks(userId, input);
  const appliedAt = input.appliedAt ?? (input.status !== "saved" ? new Date() : null);
  return view(await db.application.create({ data: { userId, ...input, appliedAt }, include }));
}

export async function updateApplication(userId: string, id: string, input: Partial<ApplicationInput>) {
  const existing = await db.application.findFirst({ where: { id, userId }, select: { id: true, status: true, appliedAt: true } });
  if (!existing) throw notFound("Application");
  await checkLinks(userId, input);
  // Moving out of "saved" for the first time stamps the applied date unless provided.
  const appliedAt = input.appliedAt !== undefined ? input.appliedAt : (input.status && input.status !== "saved" && existing.status === "saved" && !existing.appliedAt ? new Date() : undefined);
  return view(await db.application.update({ where: { id }, data: { ...input, ...(appliedAt !== undefined ? { appliedAt } : {}) }, include }));
}

export async function deleteApplication(userId: string, id: string) {
  const res = await db.application.deleteMany({ where: { id, userId } });
  if (res.count === 0) throw notFound("Application");
}
