import { withAuth, ok, parseBody } from "@/server/api";
import { questionsForUser, targetSchema } from "@/features/career/service";

export const POST = withAuth(async ({ userId, req }) => ok(await questionsForUser(userId, await parseBody(req, targetSchema))));
