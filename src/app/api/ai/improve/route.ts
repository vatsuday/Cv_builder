import { withAuth, ok, parseBody } from "@/server/api";
import { improveSchema } from "@/features/assistant/schemas";
import { improveText } from "@/features/assistant/service";

export const POST = withAuth(async ({ userId, req }) => {
  const input = await parseBody(req, improveSchema);
  return ok(await improveText(userId, input));
}, { limit: "ai" });
