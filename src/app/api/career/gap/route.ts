import { withAuth, ok, parseBody } from "@/server/api";
import { gapForUser, targetSchema } from "@/features/career/service";

export const POST = withAuth(async ({ userId, req }) => ok(await gapForUser(userId, await parseBody(req, targetSchema))));
