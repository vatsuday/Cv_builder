import { withAuth, ok, parseBody } from "@/server/api";
import { updatePortfolioSchema } from "@/features/portfolio/schemas";
import { getOrCreatePortfolio, updatePortfolio } from "@/features/portfolio/service";

export const GET = withAuth(async ({ userId }) => ok(await getOrCreatePortfolio(userId)));

export const PATCH = withAuth(async ({ userId, req }) => {
  const input = await parseBody(req, updatePortfolioSchema);
  return ok(await updatePortfolio(userId, input));
});
