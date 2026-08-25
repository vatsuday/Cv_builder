import { withAuth, ok } from "@/server/api";
import { deleteAnalysis, getAnalysis } from "@/features/ats/service";

export const GET = withAuth(async ({ userId, params }) => ok(await getAnalysis(userId, params.id)));

export const DELETE = withAuth(async ({ userId, params }) => {
  await deleteAnalysis(userId, params.id);
  return ok({ deleted: true });
});
