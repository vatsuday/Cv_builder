import { withAuth, ok } from "@/server/api";
import { usageSummary } from "@/lib/ai";

export const GET = withAuth(async ({ userId }) => ok(await usageSummary(userId)));
