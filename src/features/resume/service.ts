import { db } from "@/lib/db";
import { notFound } from "@/lib/errors";
import { getFullProfile } from "@/features/profile/service";
import { buildResumeData, type ResumeData } from "./build";
import { normalizeConfig, type CreateResumeInput, type UpdateResumeInput, type ResumeConfig } from "./schemas";

const summarySelect = { id: true, title: true, targetRole: true, templateId: true, createdAt: true, updatedAt: true } as const;

export async function listResumes(userId: string) {
  return db.resume.findMany({ where: { userId }, orderBy: { updatedAt: "desc" }, select: summarySelect });
}

export async function getResume(userId: string, id: string) {
  const r = await db.resume.findFirst({ where: { id, userId } });
  if (!r) throw notFound("Resume");
  return { ...r, config: normalizeConfig(safeJson(r.config)) };
}

export async function createResume(userId: string, input: CreateResumeInput) {
  return db.resume.create({
    data: { userId, title: input.title, targetRole: input.targetRole, templateId: input.templateId, config: JSON.stringify(normalizeConfig({})) },
    select: summarySelect,
  });
}

export async function updateResume(userId: string, id: string, input: UpdateResumeInput) {
  const existing = await getResume(userId, id);
  const config: ResumeConfig = input.config ? normalizeConfig({ ...existing.config, ...input.config, overrides: { ...existing.config.overrides, ...(input.config.overrides ?? {}) } }) : existing.config;
  const r = await db.resume.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.targetRole !== undefined ? { targetRole: input.targetRole } : {}),
      ...(input.templateId !== undefined ? { templateId: input.templateId } : {}),
      config: JSON.stringify(config),
    },
  });
  return { ...r, config };
}

export async function deleteResume(userId: string, id: string) {
  const res = await db.resume.deleteMany({ where: { id, userId } });
  if (res.count === 0) throw notFound("Resume");
}

export async function duplicateResume(userId: string, id: string) {
  const src = await getResume(userId, id);
  return db.resume.create({
    data: { userId, title: `${src.title} (copy)`.slice(0, 100), targetRole: src.targetRole, templateId: src.templateId, config: JSON.stringify(src.config) },
    select: summarySelect,
  });
}

/** Render-ready data for a resume: live profile merged with the resume's config. */
export async function getResumeData(userId: string, id: string): Promise<{ resume: Awaited<ReturnType<typeof getResume>>; data: ResumeData }> {
  const [resume, profile] = await Promise.all([getResume(userId, id), getFullProfile(userId)]);
  return { resume, data: buildResumeData(profile, resume.config) };
}

// ---------- versions ----------
const MAX_VERSIONS = 20;

export async function listVersions(userId: string, resumeId: string) {
  await getResume(userId, resumeId);
  return db.resumeVersion.findMany({ where: { resumeId }, orderBy: { createdAt: "desc" }, select: { id: true, label: true, createdAt: true } });
}

export async function createVersion(userId: string, resumeId: string, label: string) {
  const { resume, data } = await getResumeData(userId, resumeId);
  const v = await db.resumeVersion.create({
    data: { resumeId, label, snapshot: JSON.stringify({ title: resume.title, targetRole: resume.targetRole, templateId: resume.templateId, config: resume.config, data }) },
    select: { id: true, label: true, createdAt: true },
  });
  // Keep history bounded.
  const old = await db.resumeVersion.findMany({ where: { resumeId }, orderBy: { createdAt: "desc" }, skip: MAX_VERSIONS, select: { id: true } });
  if (old.length) await db.resumeVersion.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
  return v;
}

/** Restore settings (title, template, config) from a version. Profile data itself is always live. */
export async function restoreVersion(userId: string, resumeId: string, versionId: string) {
  await getResume(userId, resumeId);
  const v = await db.resumeVersion.findFirst({ where: { id: versionId, resumeId } });
  if (!v) throw notFound("Version");
  const snap = safeJson(v.snapshot) as { title?: string; targetRole?: string; templateId?: string; config?: unknown } | null;
  if (!snap) throw notFound("Version");
  return updateResume(userId, resumeId, { title: snap.title, targetRole: snap.targetRole, templateId: snap.templateId as UpdateResumeInput["templateId"], config: normalizeConfig(snap.config) });
}

function safeJson(s: string): unknown {
  try { return JSON.parse(s); } catch { return null; }
}
