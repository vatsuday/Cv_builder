import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { listResumes } from "@/features/resume/service";
import { TemplatesLanding } from "@/features/resume/templates-landing";

export const metadata: Metadata = { title: "Templates" };

export default async function Page() {
  const session = await auth();
  const resumes = await listResumes(session!.user.id);
  return <TemplatesLanding resumes={resumes.map((r) => ({ id: r.id, title: r.title, targetRole: r.targetRole ?? "" }))} />;
}
