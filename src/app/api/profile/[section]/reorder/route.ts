import { withAuth, ok, parseBody } from "@/server/api";
import { notFound } from "@/lib/errors";
import { isSectionKey, reorderSchema } from "@/features/profile/sections";
import { reorderItems } from "@/features/profile/repository";

export const POST = withAuth(async ({ userId, req, params }) => {
  const key = params.section;
  if (!isSectionKey(key)) throw notFound("Profile section");
  const { ids } = await parseBody(req, reorderSchema);
  await reorderItems(userId, key, ids);
  return ok({ reordered: true });
});
