import { withAuth, ok, parseBody } from "@/server/api";
import { applySchema, suggestSchema, suggestEnhancements, applyEnhancements } from "@/features/enhance/service";

// POST = generate suggestions; PUT = apply accepted ones.
export const POST = withAuth(async ({ userId, req, params }) => {
  const input = await parseBody(req, suggestSchema);
  return ok(await suggestEnhancements(userId, params.id, input));
}, { limit: "ai" });

export const PUT = withAuth(async ({ userId, req, params }) => {
  const input = await parseBody(req, applySchema);
  return ok(await applyEnhancements(userId, params.id, input));
});
