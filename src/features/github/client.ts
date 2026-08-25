import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import type { GithubRepo, GithubSnapshot } from "./schemas";

/* Public GitHub REST API client. No OAuth needed for public data.
   Optional GITHUB_TOKEN raises the rate limit (60/h unauthenticated → 5000/h). */

const API = "https://api.github.com";
const README_CHECK_LIMIT = 8; // per-repo README checks are extra requests; cap them.

function headers() {
  const h: Record<string, string> = { Accept: "application/vnd.github+json", "User-Agent": "CareerOS", "X-GitHub-Api-Version": "2022-11-28" };
  if (process.env.GITHUB_TOKEN) h.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return h;
}

async function gh<T>(path: string, init?: RequestInit): Promise<{ status: number; data: T | null }> {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), 12_000);
  try {
    const res = await fetch(`${API}${path}`, { ...init, headers: { ...headers(), ...(init?.headers ?? {}) }, signal: ac.signal, cache: "no-store" });
    if (res.status === 403 && res.headers.get("x-ratelimit-remaining") === "0") throw new AppError("RATE_LIMITED", "GitHub's public API limit was reached. Please try again in about an hour.");
    if (res.status === 404) return { status: 404, data: null };
    if (!res.ok) throw new AppError("INTERNAL_ERROR", "GitHub didn't respond as expected. Please try again.");
    return { status: res.status, data: (await res.json()) as T };
  } catch (e) {
    if (e instanceof AppError) throw e;
    logger.warn({ err: (e as Error).message, path }, "github fetch failed");
    throw new AppError("INTERNAL_ERROR", "Couldn't reach GitHub. Check your connection and try again.");
  } finally {
    clearTimeout(t);
  }
}

interface GhUser { login: string; name: string | null; bio: string | null; company: string | null; location: string | null; blog: string | null; public_repos: number; followers: number; created_at: string }
interface GhRepo { name: string; description: string | null; language: string | null; stargazers_count: number; forks_count: number; html_url: string; pushed_at: string; fork: boolean; topics?: string[] }

export async function fetchGithubSnapshot(username: string): Promise<GithubSnapshot> {
  if (process.env.GITHUB_MOCK === "1") return mockSnapshot(username);

  const user = await gh<GhUser>(`/users/${encodeURIComponent(username)}`);
  if (!user.data) throw new AppError("NOT_FOUND", `GitHub user "${username}" was not found.`);
  const u = user.data;

  const reposRes = await gh<GhRepo[]>(`/users/${encodeURIComponent(username)}/repos?sort=pushed&per_page=30&type=owner`);
  const raw = reposRes.data ?? [];
  const repos: GithubRepo[] = raw.map((r) => ({ name: r.name, description: r.description ?? "", language: r.language ?? "", stars: r.stargazers_count, forks: r.forks_count, url: r.html_url, pushedAt: r.pushed_at, fork: r.fork, topics: r.topics ?? [], hasReadme: null, readmeLength: null }));

  // README checks for the most relevant own repos.
  const toCheck = repos.filter((r) => !r.fork).sort((a, b) => b.stars - a.stars || b.pushedAt.localeCompare(a.pushedAt)).slice(0, README_CHECK_LIMIT);
  await Promise.all(toCheck.map(async (r) => {
    const res = await gh<{ size: number }>(`/repos/${encodeURIComponent(username)}/${encodeURIComponent(r.name)}/readme`);
    r.hasReadme = res.data !== null;
    r.readmeLength = res.data?.size ?? 0;
  }));

  const profileReadme = await gh<{ content: string; encoding: string }>(`/repos/${encodeURIComponent(username)}/${encodeURIComponent(username)}/readme`);
  const readmeText = profileReadme.data?.content ? Buffer.from(profileReadme.data.content, "base64").toString("utf8") : null;

  return {
    username: u.login, name: u.name ?? "", bio: u.bio ?? "", company: u.company ?? "", location: u.location ?? "", blog: u.blog ?? "",
    publicRepos: u.public_repos, followers: u.followers, createdAt: u.created_at, profileReadme: readmeText, repos,
  };
}

/** Deterministic fixture for tests and offline development. */
export function mockSnapshot(username: string): GithubSnapshot {
  if (username === "nobody-404") throw new AppError("NOT_FOUND", `GitHub user "${username}" was not found.`);
  return {
    username, name: "Mock User", bio: "", company: "", location: "Pune", blog: "", publicRepos: 4, followers: 3, createdAt: "2021-01-01T00:00:00Z", profileReadme: null,
    repos: [
      { name: "inventory-api", description: "Inventory management REST API with Spring Boot", language: "Java", stars: 2, forks: 0, url: `https://github.com/${username}/inventory-api`, pushedAt: new Date().toISOString(), fork: false, topics: ["java", "spring-boot"], hasReadme: true, readmeLength: 900 },
      { name: "portfolio", description: "", language: "TypeScript", stars: 0, forks: 0, url: `https://github.com/${username}/portfolio`, pushedAt: "2023-01-01T00:00:00Z", fork: false, topics: [], hasReadme: false, readmeLength: 0 },
      { name: "react", description: "fork", language: "JavaScript", stars: 0, forks: 0, url: `https://github.com/${username}/react`, pushedAt: "2022-01-01T00:00:00Z", fork: true, topics: [], hasReadme: null, readmeLength: null },
    ],
  };
}
