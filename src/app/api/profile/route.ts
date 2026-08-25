import { withAuth, ok, parseBody } from "@/server/api";
import { basicsSchema } from "@/features/profile/sections";
import { getFullProfile, updateBasics, computeReadiness } from "@/features/profile/service";

export const GET = withAuth(async ({ userId }) => {
  const profile = await getFullProfile(userId);
  return ok({ ...profile, readiness: computeReadiness(profile) });
});

export const PATCH = withAuth(async ({ userId, req }) => {
  const input = await parseBody(req, basicsSchema.partial());
  const res = await updateBasics(userId, input);
  return ok(res);
});
