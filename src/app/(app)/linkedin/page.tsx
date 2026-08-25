import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { analyzeForUser, getLinkedin } from "@/features/linkedin/service";
import { getFullProfile } from "@/features/profile/service";
import { LinkedinOptimizer } from "@/features/linkedin/linkedin-optimizer";

export const metadata: Metadata = { title: "LinkedIn Optimizer" };

export default async function LinkedinPage() {
  const session = await auth();
  const userId = session!.user.id;
  const [data, profile] = await Promise.all([getLinkedin(userId), getFullProfile(userId)]);
  const analysis = await analyzeForUser(userId, data);
  return <LinkedinOptimizer initial={data} initialAnalysis={analysis} profileHeadline={profile.basics.headline} profileSummary={profile.basics.summary} profileSkills={profile.sections.skills.filter((s) => s.enabled !== false).map((s) => String(s.name))} />;
}
