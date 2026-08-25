import { withAuth, ok, parseBody } from "@/server/api";
import { renameSchema } from "@/features/assistant/schemas";
import { deleteConversation, getConversation, renameConversation } from "@/features/assistant/service";

export const GET = withAuth(async ({ userId, params }) => ok(await getConversation(userId, params.id)));

export const PATCH = withAuth(async ({ userId, req, params }) => {
  const { title } = await parseBody(req, renameSchema);
  return ok(await renameConversation(userId, params.id, title));
});

export const DELETE = withAuth(async ({ userId, params }) => {
  await deleteConversation(userId, params.id);
  return ok({ deleted: true });
});
