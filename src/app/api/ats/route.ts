import { withAuth, ok, parseBody } from "@/server/api";
import { analyzeSchema, listAnalyses, runAnalysis } from "@/features/ats/service";

export const GET = withAuth(async ({ userId }) => ok(await listAnalyses(userId)));

export const POST = withAuth(async ({ userId, req }) => {
  const input = await parseBody(req, analyzeSchema);
  return ok(await runAnalysis(userId, input), { status: 201 });
});
