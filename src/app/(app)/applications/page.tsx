import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { listApplications } from "@/features/applications/service";
import { listResumes } from "@/features/resume/service";
import { listCoverLetters } from "@/features/cover-letter/service";
import { Applications } from "@/features/applications/applications";

export const metadata: Metadata = { title: "Applications" };

export default async function ApplicationsPage() {
  const session = await auth();
  const userId = session!.user.id;
  const [{ items, stats }, resumes, letters] = await Promise.all([listApplications(userId), listResumes(userId), listCoverLetters(userId)]);
  return <Applications initial={items} initialStats={stats} resumes={resumes.map((r) => ({ id: r.id, title: r.title }))} letters={letters.map((l) => ({ id: l.id, title: l.title }))} />;
}
