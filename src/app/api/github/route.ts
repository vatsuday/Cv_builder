import { withAuth, ok, parseBody } from "@/server/api";
import { githubUsernameSchema } from "@/features/github/schemas";
import { disconnectGithub, getGithub, refreshGithub } from "@/features/github/service";

export const GET = withAuth(async ({ userId }) => ok(await getGithub(userId)));

export const POST = withAuth(async ({ userId, req }) => {
  const { username } = await parseBody(req, githubUsernameSchema);
  return ok(await refreshGithub(userId, username));
}, { limit: "ai" }); // external API calls: use the stricter bucket

export const DELETE = withAuth(async ({ userId }) => {
  await disconnectGithub(userId);
  return ok({ deleted: true });
});
