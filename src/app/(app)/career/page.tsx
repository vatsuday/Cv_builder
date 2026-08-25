import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getFullProfile } from "@/features/profile/service";
import { roleOptions } from "@/features/career/service";
import { findRole } from "@/features/career/roles";
import { CareerGrowth } from "@/features/career/career-growth";

export const metadata: Metadata = { title: "Career Growth" };

export default async function CareerPage() {
  const session = await auth();
  const userId = session!.user.id;
  const [profile, jobs] = await Promise.all([
    getFullProfile(userId),
    db.jobDescription.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 15, select: { id: true, title: true, company: true } }),
  ]);
  const suggested = profile.basics.targetRoles.map((r) => findRole(r)?.id).find(Boolean) ?? "backend";
  return <CareerGrowth roles={roleOptions} jobs={jobs} defaultRoleId={suggested} />;
}
