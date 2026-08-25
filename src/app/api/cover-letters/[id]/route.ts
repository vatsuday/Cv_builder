import { withAuth, ok, parseBody } from "@/server/api";
import { updateLetterSchema } from "@/features/cover-letter/schemas";
import { deleteCoverLetter, getCoverLetter, updateCoverLetter } from "@/features/cover-letter/service";

export const GET = withAuth(async ({ userId, params }) => ok(await getCoverLetter(userId, params.id)));

export const PATCH = withAuth(async ({ userId, req, params }) => {
  const input = await parseBody(req, updateLetterSchema);
  return ok(await updateCoverLetter(userId, params.id, input));
});

export const DELETE = withAuth(async ({ userId, params }) => {
  await deleteCoverLetter(userId, params.id);
  return ok({ deleted: true });
});
