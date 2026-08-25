import { withAuth, ok, parseBody } from "@/server/api";
import { publishSchema } from "@/features/portfolio/schemas";
import { setPublished } from "@/features/portfolio/service";

export const POST = withAuth(async ({ userId, req }) => {
  const { published } = await parseBody(req, publishSchema);
  return ok(await setPublished(userId, published));
});
