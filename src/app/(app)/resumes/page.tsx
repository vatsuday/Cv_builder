import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { listResumes } from "@/features/resume/service";
import { latestAnalysis } from "@/features/ats/content-service";
import { ResumeList } from "@/features/resume/resume-list";

export const metadata: Metadata = { title: "My Resumes" };

export default async function ResumesPage() {
  const session = await auth();
  const userId = session!.user.id;
  const resumes = await listResumes(userId);
  const scores = await Promise.all(resumes.map((r) => latestAnalysis(userId, r.id).then((a) => a?.analysis.score ?? null).catch(() => null)));
  return (
    <ResumeList
      initial={resumes.map((r, i) => ({ id: r.id, title: r.title, templateId: r.templateId, hasSource: Boolean(r.sourceFileId), score: scores[i], updatedAt: r.updatedAt.toISOString() }))}
    />
  );
}
