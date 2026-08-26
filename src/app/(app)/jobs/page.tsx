import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { listResumes } from "@/features/resume/service";
import { findJobsForUser, listApplications } from "@/features/jobs/service";
import { JobsPage } from "@/features/jobs/jobs-page";

export const metadata: Metadata = { title: "Jobs" };

export default async function Page() {
  const session = await auth();
  const userId = session!.user.id;
  const [resumes, applications] = await Promise.all([listResumes(userId), listApplications(userId)]);
  // Initial listings are fetched here (feeds are cached 15 min server-side); later searches go through /api/jobs.
  const initialView = resumes[0] ? await findJobsForUser(userId, { resumeId: resumes[0].id }).catch(() => null) : null;
  return (
    <JobsPage
      resumes={resumes.map((r) => ({ id: r.id, title: r.title, targetRole: r.targetRole }))}
      initialView={initialView}
      initialApplications={applications.map((a) => ({ ...a, createdAt: a.createdAt.toISOString(), updatedAt: a.updatedAt.toISOString() }))}
    />
  );
}
