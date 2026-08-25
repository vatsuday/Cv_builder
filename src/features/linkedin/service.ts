import { db } from "@/lib/db";
import { parseJsonArray } from "@/lib/utils";
import { getFullProfile } from "@/features/profile/service";
import { analyzeLinkedin } from "./analyze";
import type { LinkedinInput } from "./schemas";

export async function getLinkedin(userId: string): Promise<LinkedinInput> {
  const row = await db.linkedinProfile.upsert({ where: { userId }, create: { userId }, update: {} });
  return { headline: row.headline, about: row.about, customUrl: row.customUrl, skills: parseJsonArray(row.skills), featured: parseJsonArray(row.featured), openToWork: row.openToWork };
}

export async function saveLinkedin(userId: string, input: LinkedinInput) {
  await db.linkedinProfile.upsert({
    where: { userId },
    create: { userId, ...input, skills: JSON.stringify(input.skills), featured: JSON.stringify(input.featured) },
    update: { ...input, skills: JSON.stringify(input.skills), featured: JSON.stringify(input.featured) },
  });
  return input;
}

export async function analyzeForUser(userId: string, input?: LinkedinInput) {
  const [li, profile] = await Promise.all([input ?? getLinkedin(userId), getFullProfile(userId)]);
  return analyzeLinkedin(li, profile);
}
