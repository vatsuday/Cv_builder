import { withAuth, ok, parseBody } from "@/server/api";
import { updateResumeSchema } from "@/features/resume/schemas";
import { deleteResume, getResumeData, updateResume } from "@/features/resume/service";

export const GET = withAuth(async ({ userId, params }) => ok(await getResumeData(userId, params.id)));

export const PATCH = withAuth(async ({ userId, req, params }) => {
  const input = await parseBody(req, updateResumeSchema);
  return ok(await updateResume(userId, params.id, input));
});

export const DELETE = withAuth(async ({ userId, params }) => {
  await deleteResume(userId, params.id);
  return ok({ deleted: true });
});
