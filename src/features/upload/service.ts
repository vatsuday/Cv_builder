import { db } from "@/lib/db";
import { AppError, notFound } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { deleteUpload, readUpload, saveUpload } from "@/lib/storage";
import { detectKind, extractText, MAX_FILE_BYTES, SUPPORTED } from "./extract";
import { structureText } from "./structure";
import { parseContent } from "@/features/resume/content";

const MAX_RESUMES = 25;

export interface UploadResult { resumeId: string; fileId: string; title: string; sections: number; words: number; warnings: string[] }

/** Validate → store original → extract → structure → create resume (+ "Original" version). */
export async function ingestUpload(userId: string, file: { name: string; size: number; type: string; buffer: Buffer }): Promise<UploadResult> {
  if (file.size === 0) throw new AppError("VALIDATION_ERROR", "That file is empty.");
  if (file.size > MAX_FILE_BYTES) throw new AppError("VALIDATION_ERROR", "File is too large. Maximum size is 10 MB.");
  const kind = detectKind(file.buffer, file.name);
  if (!kind) throw new AppError("VALIDATION_ERROR", "Unsupported file type. Please upload a PDF, DOCX or DOC file.");
  if ((await db.resume.count({ where: { userId } })) >= MAX_RESUMES) throw new AppError("CONFLICT", `You can keep up to ${MAX_RESUMES} resumes. Delete one to upload another.`);

  const text = await extractText(file.buffer, kind);
  const warnings: string[] = [];
  if (text.split(/\s+/).filter(Boolean).length < 30) warnings.push("Very little text was found. If your CV is a scanned image, ATS systems can't read it either — consider a text-based version.");

  const content = structureText(text);
  if (!content.header.name) warnings.push("We couldn't detect your name at the top of the document — please check the header in the editor.");
  if (content.sections.every((s) => s.type === "custom")) warnings.push("Section headings weren't recognised. Review and rename sections in the editor so ATS systems can find them.");

  const rel = await saveUpload(userId, SUPPORTED[kind].ext[0], file.buffer);
  const uploaded = await db.uploadedFile.create({ data: { userId, originalName: file.name.slice(0, 200), mimeType: SUPPORTED[kind].mime[0], size: file.size, storagePath: rel, extractedText: text.slice(0, 200_000) }, select: { id: true } });
  const title = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 100) || "My Resume";
  const resume = await db.resume.create({ data: { userId, title, sourceFileId: uploaded.id, content: JSON.stringify(content), config: "{}" }, select: { id: true } });
  await db.resumeVersion.create({ data: { resumeId: resume.id, label: "Original (as uploaded)", snapshot: JSON.stringify({ content, templateId: "ats-professional", config: {} }) } });
  await db.auditLog.create({ data: { userId, action: "resume.upload", entity: "resume", entityId: resume.id, meta: JSON.stringify({ kind, size: file.size }) } });
  // Analyze immediately so the workspace opens with a score.
  const { runContentAnalysis } = await import("@/features/ats/content-service");
  await runContentAnalysis(userId, resume.id).catch((e) => logger.warn({ err: (e as Error).message }, "initial analysis failed"));
  logger.info({ userId, resumeId: resume.id, kind, words: text.length }, "resume uploaded");
  return { resumeId: resume.id, fileId: uploaded.id, title, sections: content.sections.length, words: text.split(/\s+/).filter(Boolean).length, warnings };
}

export async function getOriginalFile(userId: string, fileId: string) {
  const f = await db.uploadedFile.findFirst({ where: { id: fileId, userId } });
  if (!f) throw notFound("File");
  return { meta: f, data: await readUpload(f.storagePath) };
}

export async function deleteFile(userId: string, fileId: string) {
  const f = await db.uploadedFile.findFirst({ where: { id: fileId, userId }, select: { id: true, storagePath: true } });
  if (!f) throw notFound("File");
  await deleteUpload(f.storagePath);
  await db.uploadedFile.delete({ where: { id: f.id } });
}

/** Re-parse from stored text (used after parser improvements or by "reset to upload"). */
export async function reparse(userId: string, resumeId: string) {
  const r = await db.resume.findFirst({ where: { id: resumeId, userId }, include: { sourceFile: true } });
  if (!r?.sourceFile) throw notFound("Original upload");
  const content = structureText(r.sourceFile.extractedText);
  await db.resume.update({ where: { id: r.id }, data: { content: JSON.stringify(content) } });
  return parseContent(content);
}
