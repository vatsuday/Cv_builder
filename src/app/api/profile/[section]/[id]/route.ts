import { z } from "zod";
import { withAuth, ok, parseBody } from "@/server/api";
import { notFound } from "@/lib/errors";
import { isSectionKey, SECTIONS } from "@/features/profile/sections";
import { deleteItem, updateItem } from "@/features/profile/repository";

function section(params: Record<string, string>) {
  const key = params.section;
  if (!isSectionKey(key)) throw notFound("Profile section");
  return key;
}

const toggleSchema = z.object({ enabled: z.boolean().optional(), order: z.number().int().min(0).optional() }).strict();

export const PATCH = withAuth(async ({ userId, req, params }) => {
  const key = section(params);
  // Enable/disable toggles send only { enabled }; everything else is a full validated update.
  const body = await parseBody(req, z.record(z.string(), z.unknown()));
  const isToggle = Object.keys(body).every((k) => k === "enabled" || k === "order");
  const data = isToggle ? toggleSchema.parse(body) : SECTIONS[key].schema.parse(body);
  return ok(await updateItem(userId, key, params.id, data as Record<string, unknown>));
});

export const DELETE = withAuth(async ({ userId, params }) => {
  await deleteItem(userId, section(params), params.id);
  return ok({ deleted: true });
});
