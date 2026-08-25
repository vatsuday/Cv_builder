import { z } from "zod";
import { withAuth, ok, parseBody } from "@/server/api";
import { basicsSchema } from "@/features/profile/sections";
import { getFullProfile, updateBasics, computeReadiness } from "@/features/profile/service";
import { pickProvided } from "@/lib/utils";

export const GET = withAuth(async ({ userId }) => {
  const profile = await getFullProfile(userId);
  return ok({ ...profile, readiness: computeReadiness(profile) });
});

export const PATCH = withAuth(async ({ userId, req }) => {
  // Partial update: validate provided fields, but never reset the ones that weren't sent.
  const raw = await parseBody(req, z.record(z.string(), z.unknown()));
  const input = pickProvided(raw, basicsSchema.partial().parse(raw));
  const res = await updateBasics(userId, input);
  return ok(res);
});
