import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { listCoverLetters } from "@/features/cover-letter/service";
import { listResumes } from "@/features/resume/service";
import { CoverLetters } from "@/features/cover-letter/cover-letters";

export const metadata: Metadata = { title: "Cover Letters" };

export default async function CoverLettersPage() {
  const session = await auth();
  const userId = session!.user.id;
  const [letters, resumes] = await Promise.all([listCoverLetters(userId), listResumes(userId)]);
  return <CoverLetters initial={letters} resumes={resumes.map((r) => ({ id: r.id, title: r.title }))} />;
}
