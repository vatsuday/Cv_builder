import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { getGithub } from "@/features/github/service";
import { GithubOptimizer } from "@/features/github/github-optimizer";

export const metadata: Metadata = { title: "GitHub Optimizer" };

export default async function GithubPage() {
  const session = await auth();
  const initial = await getGithub(session!.user.id);
  return <GithubOptimizer initial={initial} />;
}
