import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { PageHeader } from "@/components/ui/primitives";
import { ProfileEditor } from "@/features/profile/profile-editor";
import { computeReadiness, getFullProfile } from "@/features/profile/service";

export const metadata: Metadata = { title: "My Profile" };

export default async function ProfilePage() {
  const session = await auth();
  const profile = await getFullProfile(session!.user.id);
  return (
    <>
      <PageHeader title="My Profile" description="Your master profile. Everything else — resumes, ATS checks, job matching — is built from this." />
      <ProfileEditor initial={{ ...profile, readiness: computeReadiness(profile) }} />
    </>
  );
}
