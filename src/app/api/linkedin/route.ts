import { withAuth, ok, parseBody } from "@/server/api";
import { linkedinSchema } from "@/features/linkedin/schemas";
import { analyzeForUser, getLinkedin, saveLinkedin } from "@/features/linkedin/service";

export const GET = withAuth(async ({ userId }) => {
  const data = await getLinkedin(userId);
  return ok({ data, analysis: await analyzeForUser(userId, data) });
});

export const PUT = withAuth(async ({ userId, req }) => {
  const input = await parseBody(req, linkedinSchema);
  const data = await saveLinkedin(userId, input);
  return ok({ data, analysis: await analyzeForUser(userId, data) });
});
