import { withAuth, ok } from "@/server/api";
import { createConversation, listConversations } from "@/features/assistant/service";

export const GET = withAuth(async ({ userId }) => ok(await listConversations(userId)));
export const POST = withAuth(async ({ userId }) => ok(await createConversation(userId), { status: 201 }));
