import { withAuth, ok } from "@/server/api";
import { duplicateResume } from "@/features/resume/service";

export const POST = withAuth(async ({ userId, params }) => ok(await duplicateResume(userId, params.id), { status: 201 }));
