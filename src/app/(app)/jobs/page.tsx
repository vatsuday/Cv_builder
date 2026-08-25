import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { listMatches } from "@/features/jobs/service";
import { computeReadiness, getFullProfile } from "@/features/profile/service";
import { JobMatcher } from "@/features/jobs/job-matcher";

export const metadata: Metadata = { title: "Job Matcher" };

export default async function JobsPage() {
  const session = await auth();
  const userId = session!.user.id;
  const [history, profile] = await Promise.all([listMatches(userId), getFullProfile(userId)]);
  return (
    <JobMatcher
      profileScore={computeReadiness(profile).score}
      history={history.map((h) => ({ id: h.id, score: h.score, createdAt: h.createdAt.toISOString(), jobTitle: h.job.title, company: h.job.company }))}
    />
  );
}
