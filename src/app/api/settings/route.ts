import { withAuth, ok, parseBody } from "@/server/api";
import { preferencesSchema } from "@/features/settings/schemas";
import { getPreferences, updatePreferences } from "@/features/settings/service";
import { usageSummary } from "@/lib/ai";

export const GET = withAuth(async ({ userId }) => ok({ preferences: await getPreferences(userId), usage: await usageSummary(userId) }));

export const PATCH = withAuth(async ({ userId, req }) => ok(await updatePreferences(userId, await parseBody(req, preferencesSchema))));
