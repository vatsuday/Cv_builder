import { db } from "@/lib/db";
import { AppError, notFound } from "@/lib/errors";
import { runAi, isMockProvider } from "@/lib/ai";
import { getFullProfile } from "@/features/profile/service";
import { getResumeData } from "@/features/resume/service";
import { resumeToPlainText } from "@/features/resume/build";
import { buildProfileContext, trimDocument } from "@/features/assistant/context";
import { coverLetterSystemPrompt } from "./prompts";
import type { CoverLetterView, GenerateInput } from "./schemas";

const MAX_LETTERS = 50;

function view(r: { id: string; title: string; length: string; content: string; jobId: string | null; createdAt: Date; updatedAt: Date }): CoverLetterView {
  return { id: r.id, title: r.title, length: r.length, content: r.content, jobId: r.jobId, createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt.toISOString() };
}

export async function generateCoverLetter(userId: string, input: GenerateInput): Promise<CoverLetterView> {
  const count = await db.coverLetter.count({ where: { userId } });
  if (count >= MAX_LETTERS) throw new AppError("CONFLICT", `You can keep up to ${MAX_LETTERS} cover letters. Delete one to generate another.`);

  const profile = await getFullProfile(userId);
  let resumeText: string | undefined;
  if (input.resumeId) {
    const { data } = await getResumeData(userId, input.resumeId);
    resumeText = trimDocument(resumeToPlainText(data), 2500);
  }
  const system = coverLetterSystemPrompt(buildProfileContext(profile), input.jobTitle, input.company, trimDocument(input.jobText), input.length, resumeText);
  const res = await runAi({ userId, feature: "cover-letter", system, messages: [{ role: "user", content: `Write the ${input.length} cover letter for ${input.jobTitle} at ${input.company}.` }] });
  const content = res.text.trim();
  if (!content) throw new AppError("AI_UNAVAILABLE", "The AI didn't return a letter. Please try again.");

  const job = await db.jobDescription.create({ data: { userId, title: input.jobTitle, company: input.company, content: input.jobText }, select: { id: true } });
  const row = await db.coverLetter.create({ data: { userId, jobId: job.id, title: `${input.jobTitle} – ${input.company}`.slice(0, 120), length: input.length, content } });
  return { ...view(row), offline: isMockProvider() };
}

export async function listCoverLetters(userId: string) {
  const rows = await db.coverLetter.findMany({ where: { userId }, orderBy: { updatedAt: "desc" }, select: { id: true, title: true, length: true, content: true, jobId: true, createdAt: true, updatedAt: true } });
  return rows.map(view);
}

export async function getCoverLetter(userId: string, id: string) {
  const row = await db.coverLetter.findFirst({ where: { id, userId } });
  if (!row) throw notFound("Cover letter");
  return view(row);
}

export async function updateCoverLetter(userId: string, id: string, input: { title?: string; content?: string }) {
  await getCoverLetter(userId, id);
  return view(await db.coverLetter.update({ where: { id }, data: input }));
}

export async function deleteCoverLetter(userId: string, id: string) {
  const res = await db.coverLetter.deleteMany({ where: { id, userId } });
  if (res.count === 0) throw notFound("Cover letter");
}
