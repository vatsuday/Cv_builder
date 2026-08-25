import { withAuth, ok } from "@/server/api";
import { restoreVersion } from "@/features/resume/service";

export const POST = withAuth(async ({ userId, params }) => ok(await restoreVersion(userId, params.id, params.versionId)));
