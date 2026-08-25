import { db } from "@/lib/db";
import { parseJsonArray } from "@/lib/utils";
import { SECTION_KEYS, type BasicsInput } from "./sections";
import type { FullProfile } from "./readiness";

export { computeReadiness, type FullProfile, type Readiness, type ReadinessCheck } from "./readiness";
import { deserialize, getProfileId } from "./repository";

/** Everything from the master profile, deserialized. Used by resume, ATS, AI context, etc. */
export async function getFullProfile(userId: string): Promise<FullProfile> {
  const profileId = await getProfileId(userId);
  const p = await db.profile.findUniqueOrThrow({
    where: { id: profileId },
    include: {
      educations: { orderBy: { order: "asc" } },
      experiences: { orderBy: { order: "asc" } },
      projects: { orderBy: { order: "asc" } },
      skills: { orderBy: { order: "asc" } },
      certifications: { orderBy: { order: "asc" } },
      achievements: { orderBy: { order: "asc" } },
      languages: { orderBy: { order: "asc" } },
      socialLinks: { orderBy: { order: "asc" } },
      volunteering: { orderBy: { order: "asc" } },
      publications: { orderBy: { order: "asc" } },
    },
  });
  const sections = Object.fromEntries(
    SECTION_KEYS.map((k) => [k, (p[k] as Record<string, unknown>[]).map((r) => deserialize(k, r))]),
  ) as FullProfile["sections"];
  return {
    basics: {
      id: p.id, updatedAt: p.updatedAt,
      firstName: p.firstName, lastName: p.lastName, headline: p.headline, email: p.email, phone: p.phone,
      city: p.city, country: p.country, summary: p.summary, objective: p.objective,
      targetRoles: parseJsonArray(p.targetRoles), targetIndustries: parseJsonArray(p.targetIndustries), interests: parseJsonArray(p.interests),
    },
    sections,
  };
}

export async function updateBasics(userId: string, input: Partial<BasicsInput>) {
  const profileId = await getProfileId(userId);
  const { targetRoles, targetIndustries, interests, ...rest } = input;
  return db.profile.update({
    where: { id: profileId },
    data: {
      ...rest,
      ...(targetRoles ? { targetRoles: JSON.stringify(targetRoles) } : {}),
      ...(targetIndustries ? { targetIndustries: JSON.stringify(targetIndustries) } : {}),
      ...(interests ? { interests: JSON.stringify(interests) } : {}),
    },
    select: { id: true, updatedAt: true },
  });
}
