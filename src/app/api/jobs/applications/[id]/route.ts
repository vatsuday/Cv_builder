import { withAuth, ok, parseBody } from "@/server/api";
import { updateApplicationSchema } from "@/features/jobs/schemas";
import { deleteApplication, updateApplication } from "@/features/jobs/service";

export const PATCH = withAuth(async ({ userId, req, params }) => {
  const input = await parseBody(req, updateApplicationSchema);
  return ok(await updateApplication(userId, params.id, input));
});

export const DELETE = withAuth(async ({ userId, params }) => {
  await deleteApplication(userId, params.id);
  return ok({ id: params.id });
});
