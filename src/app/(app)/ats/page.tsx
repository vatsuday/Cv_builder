import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { listResumes } from "@/features/resume/service";
import { listAnalyses } from "@/features/ats/service";
import { AtsAnalyzer } from "@/features/ats/ats-analyzer";

export const metadata: Metadata = { title: "ATS Analyzer" };

export default async function AtsPage() {
  const session = await auth();
  const userId = session!.user.id;
  const [resumes, history] = await Promise.all([listResumes(userId), listAnalyses(userId)]);
  return (
    <AtsAnalyzer
      resumes={resumes.map((r) => ({ id: r.id, title: r.title, targetRole: r.targetRole }))}
      history={history.map((h) => ({ id: h.id, score: h.score, createdAt: h.createdAt.toISOString(), resumeTitle: h.resume?.title ?? "Deleted resume", jobTitle: h.job?.title ?? "Job", company: h.job?.company ?? "" }))}
    />
  );
}
