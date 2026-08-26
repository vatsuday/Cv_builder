import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { getResume, listVersions } from "@/features/resume/service";
import { analysisHistory, latestAnalysis } from "@/features/ats/content-service";
import { ResumeWorkspace, type Tab } from "@/features/resume/workspace";

export const metadata: Metadata = { title: "Resume" };

async function load(userId: string, id: string) {
  const [resume, versions, analysis, history] = await Promise.all([getResume(userId, id), listVersions(userId, id), latestAnalysis(userId, id), analysisHistory(userId, id)]);
  return { resume, versions, analysis, history };
}

export default async function ResumePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const [{ id }, { tab }] = await Promise.all([params, searchParams]);
  const session = await auth();
  const userId = session!.user.id;
  let loaded: Awaited<ReturnType<typeof load>>;
  try { loaded = await load(userId, id); }
  catch (e) { if (e instanceof AppError && e.code === "NOT_FOUND") notFound(); throw e; }
  const { resume, versions, analysis, history } = loaded;
  const initialTab = (["analyze", "enhance", "template", "edit"] as Tab[]).includes(tab as Tab) ? (tab as Tab) : "analyze";
  return (
    <ResumeWorkspace
      resume={{ id: resume.id, title: resume.title, targetRole: resume.targetRole ?? "", templateId: resume.templateId, config: resume.config, content: resume.content, sourceFile: resume.sourceFile ? { id: resume.sourceFile.id, originalName: resume.sourceFile.originalName } : null }}
      analysis={analysis}
      history={history}
      versions={versions.map((v) => ({ ...v, createdAt: v.createdAt.toISOString() }))}
      initialTab={initialTab}
    />
  );
}
