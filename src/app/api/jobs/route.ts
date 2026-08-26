import { withAuth, ok } from "@/server/api";
import { jobsQuerySchema } from "@/features/jobs/schemas";
import { findJobsForUser } from "@/features/jobs/service";

/** GET /api/jobs?resumeId=&q=&location= — live listings ranked against a resume. */
export const GET = withAuth(async ({ userId, req }) => {
  const sp = req.nextUrl.searchParams;
  const q = jobsQuerySchema.parse({ resumeId: sp.get("resumeId") || undefined, q: sp.get("q") || undefined, location: sp.get("location") || undefined });
  return ok(await findJobsForUser(userId, q));
});
