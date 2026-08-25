import { withAuth, ok, parseBody } from "@/server/api";
import { applicationSchema } from "@/features/applications/schemas";
import { createApplication, listApplications } from "@/features/applications/service";

export const GET = withAuth(async ({ userId }) => ok(await listApplications(userId)));

export const POST = withAuth(async ({ userId, req }) => {
  const input = await parseBody(req, applicationSchema);
  return ok(await createApplication(userId, input), { status: 201 });
});
