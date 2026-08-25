import { withAuth, ok } from "@/server/api";
import { deleteMatch, getMatch } from "@/features/jobs/service";

export const GET = withAuth(async ({ userId, params }) => ok(await getMatch(userId, params.id)));

export const DELETE = withAuth(async ({ userId, params }) => {
  await deleteMatch(userId, params.id);
  return ok({ deleted: true });
});
