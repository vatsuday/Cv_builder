import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { listResumes } from "@/features/resume/service";
import { computeReadiness, getFullProfile } from "@/features/profile/service";
import { ResumeList } from "@/features/resume/resume-list";

export const metadata: Metadata = { title: "Resume Builder" };

export default async function ResumesPage() {
  const session = await auth();
  const userId = session!.user.id;
  const [resumes, profile] = await Promise.all([listResumes(userId), getFullProfile(userId)]);
  const readiness = computeReadiness(profile);
  return <ResumeList initial={resumes.map((r) => ({ ...r, createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt.toISOString() }))} profileScore={readiness.score} targetRoles={profile.basics.targetRoles} />;
}
