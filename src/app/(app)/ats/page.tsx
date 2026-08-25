import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { listResumes } from "@/features/resume/service";
import { latestAnalysis } from "@/features/ats/content-service";
import { AtsPage } from "@/features/ats/ats-page";

export const metadata: Metadata = { title: "ATS Analyzer" };

export default async function Page() {
  const session = await auth();
  const userId = session!.user.id;
  const resumes = await listResumes(userId);
  const first = resumes[0] ? await latestAnalysis(userId, resumes[0].id) : null;
  return <AtsPage resumes={resumes.map((r) => ({ id: r.id, title: r.title }))} initial={resumes[0] ? { [resumes[0].id]: first } : {}} />;
}
