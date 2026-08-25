import { db } from "@/lib/db";
import { analyzeGithub } from "./analyze";
import { fetchGithubSnapshot } from "./client";
import type { GithubAnalysis, GithubSnapshot } from "./schemas";

export interface GithubView { username: string; snapshot: GithubSnapshot | null; analysis: GithubAnalysis | null; fetchedAt: string | null }

export async function getGithub(userId: string): Promise<GithubView | null> {
  const row = await db.githubProfile.findUnique({ where: { userId } });
  if (!row) return null;
  const snapshot = safe<GithubSnapshot>(row.snapshot);
  const analysis = safe<GithubAnalysis>(row.analysis);
  return { username: row.username, snapshot, analysis, fetchedAt: row.fetchedAt?.toISOString() ?? null };
}

/** Fetch live public data, analyze, and store the snapshot so the page works offline later. */
export async function refreshGithub(userId: string, username: string): Promise<GithubView> {
  const snapshot = await fetchGithubSnapshot(username);
  const fetchedAt = new Date();
  const analysis = analyzeGithub(snapshot, fetchedAt.toISOString());
  await db.githubProfile.upsert({
    where: { userId },
    create: { userId, username: snapshot.username, snapshot: JSON.stringify(snapshot), analysis: JSON.stringify(analysis), fetchedAt },
    update: { username: snapshot.username, snapshot: JSON.stringify(snapshot), analysis: JSON.stringify(analysis), fetchedAt },
  });
  return { username: snapshot.username, snapshot, analysis, fetchedAt: fetchedAt.toISOString() };
}

export async function disconnectGithub(userId: string) {
  await db.githubProfile.deleteMany({ where: { userId } });
}

function safe<T>(s: string): T | null {
  try { const v = JSON.parse(s); return v && Object.keys(v).length ? (v as T) : null; } catch { return null; }
}
