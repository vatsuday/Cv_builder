import { withAuth, ok, parseBody } from "@/server/api";
import { createResumeSchema } from "@/features/resume/schemas";
import { createResume, listResumes } from "@/features/resume/service";
import { AppError } from "@/lib/errors";

const MAX_RESUMES = 25;

export const GET = withAuth(async ({ userId }) => ok(await listResumes(userId)));

export const POST = withAuth(async ({ userId, req }) => {
  const input = await parseBody(req, createResumeSchema);
  const count = (await listResumes(userId)).length;
  if (count >= MAX_RESUMES) throw new AppError("CONFLICT", `You can have up to ${MAX_RESUMES} resumes. Delete one to create another.`);
  return ok(await createResume(userId, input), { status: 201 });
});
