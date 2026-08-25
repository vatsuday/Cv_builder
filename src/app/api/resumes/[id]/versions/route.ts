import { withAuth, ok, parseBody } from "@/server/api";
import { createVersionSchema } from "@/features/resume/schemas";
import { createVersion, listVersions } from "@/features/resume/service";

export const GET = withAuth(async ({ userId, params }) => ok(await listVersions(userId, params.id)));

export const POST = withAuth(async ({ userId, req, params }) => {
  const { label } = await parseBody(req, createVersionSchema);
  return ok(await createVersion(userId, params.id, label), { status: 201 });
});
