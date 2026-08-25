import { withAuth, ok } from "@/server/api";
import { db } from "@/lib/db";
import { getResume } from "@/features/resume/service";
import { quickScore } from "@/features/ats/content-service";

/** Final ATS check: original-upload score vs current score. */
export const GET = withAuth(async ({ userId, params }) => {
  const resume = await getResume(userId, params.id);
  const current = quickScore(resume.content);
  // Earliest version snapshot is the "Original (as uploaded)" (or first save).
  const first = await db.resumeVersion.findFirst({ where: { resumeId: resume.id }, orderBy: { createdAt: "asc" }, select: { snapshot: true, label: true } });
  let original: number | null = null;
  if (first) {
    try { const snap = JSON.parse(first.snapshot) as { content?: unknown }; if (snap.content) original = quickScore(snap.content); } catch { /* ignore */ }
  }
  return ok({ original, current, delta: original === null ? null : current - original });
});
