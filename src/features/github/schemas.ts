import { z } from "zod";

export const githubUsernameSchema = z.object({
  username: z.string().trim().min(1, "Enter your GitHub username").max(39).regex(/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/, "That doesn't look like a GitHub username"),
});

export interface GithubRepo {
  name: string;
  description: string;
  language: string;
  stars: number;
  forks: number;
  url: string;
  pushedAt: string;
  fork: boolean;
  topics: string[];
  hasReadme: boolean | null; // null = not checked
  readmeLength: number | null;
}

export interface GithubSnapshot {
  username: string;
  name: string;
  bio: string;
  company: string;
  location: string;
  blog: string;
  publicRepos: number;
  followers: number;
  createdAt: string;
  profileReadme: string | null; // README of <username>/<username>
  repos: GithubRepo[];          // top repos by recent activity (non-fork first)
}

export interface GithubCheck { key: string; label: string; ok: boolean; weight: number; advice: string; area: "profile" | "readme" | "repos" | "documentation" | "activity" }
export interface GithubAnalysis { score: number; checks: GithubCheck[]; areas: Record<GithubCheck["area"], number>; languages: { name: string; count: number }[]; fetchedAt: string }
