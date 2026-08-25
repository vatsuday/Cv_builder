import { withAuth, ok, parseBody } from "@/server/api";
import { changePasswordSchema } from "@/features/settings/schemas";
import { changePassword } from "@/features/settings/service";

export const POST = withAuth(async ({ userId, req }) => {
  await changePassword(userId, await parseBody(req, changePasswordSchema));
  return ok({ changed: true });
}, { limit: "auth" });
