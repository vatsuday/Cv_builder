import { withAuth, ok, parseBody } from "@/server/api";
import { matchSchema } from "@/features/jobs/schemas";
import { listMatches, matchJob } from "@/features/jobs/service";

export const GET = withAuth(async ({ userId }) => ok(await listMatches(userId)));

export const POST = withAuth(async ({ userId, req }) => {
  const input = await parseBody(req, matchSchema);
  return ok(await matchJob(userId, input), { status: 201 });
});
