import { withAuth, ok, parseBody } from "@/server/api";
import { createApplicationSchema } from "@/features/jobs/schemas";
import { listApplications, recordApplication } from "@/features/jobs/service";

export const GET = withAuth(async ({ userId }) => ok(await listApplications(userId)));

/** POST /api/jobs/applications — record an application before redirecting to the employer's page. */
export const POST = withAuth(async ({ userId, req }) => {
  const input = await parseBody(req, createApplicationSchema);
  const { application, created } = await recordApplication(userId, input);
  return ok(application, { status: created ? 201 : 200 });
});
