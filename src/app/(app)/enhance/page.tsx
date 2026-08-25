import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { listResumes } from "@/features/resume/service";
import { EnhanceLanding } from "@/features/resume/enhance-landing";

export const metadata: Metadata = { title: "Enhance" };

export default async function Page() {
  const session = await auth();
  const resumes = await listResumes(session!.user.id);
  return <EnhanceLanding resumes={resumes.map((r) => ({ id: r.id, title: r.title }))} />;
}
