import { withAuth, ok, parseBody } from "@/server/api";
import { analyzeRequestSchema, latestAnalysis, runContentAnalysis } from "@/features/ats/content-service";

export const GET = withAuth(async ({ userId, params }) => ok(await latestAnalysis(userId, params.id)));

export const POST = withAuth(async ({ userId, req, params }) => {
  const body = req.headers.get("content-length") && req.headers.get("content-length") !== "0" ? await parseBody(req, analyzeRequestSchema) : {};
  return ok(await runContentAnalysis(userId, params.id, body), { status: 201 });
});
