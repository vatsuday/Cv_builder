import { withAuth, ok, parseBody } from "@/server/api";
import { notFound } from "@/lib/errors";
import { isSectionKey, SECTIONS } from "@/features/profile/sections";
import { createItem, listItems } from "@/features/profile/repository";

function section(params: Record<string, string>) {
  const key = params.section;
  if (!isSectionKey(key)) throw notFound("Profile section");
  return key;
}

export const GET = withAuth(async ({ userId, params }) => ok(await listItems(userId, section(params))));

export const POST = withAuth(async ({ userId, req, params }) => {
  const key = section(params);
  const data = await parseBody(req, SECTIONS[key].schema);
  return ok(await createItem(userId, key, data as Record<string, unknown>), { status: 201 });
});
