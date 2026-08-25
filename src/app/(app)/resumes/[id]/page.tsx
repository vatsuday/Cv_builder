import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { getResumeData, listVersions } from "@/features/resume/service";
import { getFullProfile } from "@/features/profile/service";
import { ResumeEditor } from "@/features/resume/resume-editor";

export const metadata: Metadata = { title: "Edit resume" };

async function load(userId: string, id: string) {
  const [{ resume }, profile, versions] = await Promise.all([getResumeData(userId, id), getFullProfile(userId), listVersions(userId, id)]);
  return { resume, profile, versions };
}

export default async function ResumeEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  const userId = session!.user.id;
  let loaded: Awaited<ReturnType<typeof load>>;
  try {
    loaded = await load(userId, id);
  } catch (e) {
    if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
    throw e;
  }
  const { resume, profile, versions } = loaded;
  return (
    <ResumeEditor
      resume={{ id: resume.id, title: resume.title, targetRole: resume.targetRole, templateId: resume.templateId, config: resume.config }}
      profile={profile}
      versions={versions.map((v) => ({ ...v, createdAt: v.createdAt.toISOString() }))}
    />
  );
}
