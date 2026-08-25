import { db } from "@/lib/db";
import { notFound } from "@/lib/errors";
import { contentToResumeData, type ResumeData } from "./build";
import { blankContent, contentSchema, parseContent, type ResumeContent } from "./content";
import { normalizeConfig, type CreateResumeInput, type UpdateResumeInput, type ResumeConfig } from "./schemas";

const summarySelect = { id: true, title: true, targetRole: true, templateId: true, createdAt: true, updatedAt: true, sourceFileId: true } as const;

export async function listResumes(userId: string) {
  return db.resume.findMany({ where: { userId }, orderBy: { updatedAt: "desc" }, select: summarySelect });
}

export async function getResume(userId: string, id: string) {
  const r = await db.resume.findFirst({ where: { id, userId }, include: { sourceFile: { select: { id: true, originalName: true, size: true, createdAt: true } } } });
  if (!r) throw notFound("Resume");
  return { ...r, config: normalizeConfig(safeJson(r.config)), content: parseContent(r.content) };
}

/** New blank resume (typed from scratch). */
export async function createResume(userId: string, input: CreateResumeInput) {
  return db.resume.create({
    data: { userId, title: input.title, targetRole: input.targetRole, templateId: input.templateId, config: JSON.stringify(normalizeConfig({})), content: JSON.stringify(blankContent()) },
    select: summarySelect,
  });
}

export async function updateResume(userId: string, id: string, input: UpdateResumeInput) {
  const existing = await getResume(userId, id);
  const config: ResumeConfig = input.config ? normalizeConfig({ ...existing.config, ...input.config, overrides: { ...existing.config.overrides, ...(input.config.overrides ?? {}) } }) : existing.config;
  const content: ResumeContent = input.content ? contentSchema.parse(input.content) : existing.content;
  const r = await db.resume.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.targetRole !== undefined ? { targetRole: input.targetRole } : {}),
      ...(input.templateId !== undefined ? { templateId: input.templateId } : {}),
      config: JSON.stringify(config),
      content: JSON.stringify(content),
    },
  });
  return { ...r, config, content };
}

export async function deleteResume(userId: string, id: string) {
  const r = await db.resume.findFirst({ where: { id, userId }, select: { id: true, sourceFileId: true } });
  if (!r) throw notFound("Resume");
  await db.resume.delete({ where: { id: r.id } });
  if (r.sourceFileId) {
    const { deleteFile } = await import("@/features/upload/service");
    await deleteFile(userId, r.sourceFileId).catch(() => {});
  }
}

export async function duplicateResume(userId: string, id: string) {
  const src = await getResume(userId, id);
  return db.resume.create({
    data: { userId, title: `${src.title} (copy)`.slice(0, 100), targetRole: src.targetRole, templateId: src.templateId, config: JSON.stringify(src.config), content: JSON.stringify(src.content) },
    select: summarySelect,
  });
}

/** Render-ready data for a resume from its own content. */
export async function getResumeData(userId: string, id: string): Promise<{ resume: Awaited<ReturnType<typeof getResume>>; data: ResumeData }> {
  const resume = await getResume(userId, id);
  return { resume, data: contentToResumeData(resume.content, resume.config) };
}

// ---------- versions ----------
const MAX_VERSIONS = 20;

export async function listVersions(userId: string, resumeId: string) {
  await getResume(userId, resumeId);
  return db.resumeVersion.findMany({ where: { resumeId }, orderBy: { createdAt: "desc" }, select: { id: true, label: true, createdAt: true } });
}

export async function createVersion(userId: string, resumeId: string, label: string) {
  const resume = await getResume(userId, resumeId);
  const v = await db.resumeVersion.create({
    data: { resumeId, label, snapshot: JSON.stringify({ title: resume.title, targetRole: resume.targetRole, templateId: resume.templateId, config: resume.config, content: resume.content }) },
    select: { id: true, label: true, createdAt: true },
  });
  const old = await db.resumeVersion.findMany({ where: { resumeId }, orderBy: { createdAt: "desc" }, skip: MAX_VERSIONS, select: { id: true } });
  if (old.length) await db.resumeVersion.deleteMany({ where: { id: { in: old.map((o) => o.id) } } });
  return v;
}

/** Restore content + settings from a version (the current state is snapshotted first so nothing is lost). */
export async function restoreVersion(userId: string, resumeId: string, versionId: string) {
  await getResume(userId, resumeId);
  const v = await db.resumeVersion.findFirst({ where: { id: versionId, resumeId } });
  if (!v) throw notFound("Version");
  const snap = safeJson(v.snapshot) as { title?: string; targetRole?: string; templateId?: string; config?: unknown; content?: unknown } | null;
  if (!snap) throw notFound("Version");
  await createVersion(userId, resumeId, "Before restore");
  return updateResume(userId, resumeId, { title: snap.title, targetRole: snap.targetRole, templateId: snap.templateId as UpdateResumeInput["templateId"], config: normalizeConfig(snap.config), content: parseContent(snap.content) });
}

function safeJson(s: string): unknown {
  try { return JSON.parse(s); } catch { return null; }
}
