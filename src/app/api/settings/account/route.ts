import { withAuth, ok, parseBody } from "@/server/api";
import { deleteAccountSchema } from "@/features/settings/schemas";
import { deleteAccount } from "@/features/settings/service";

export const DELETE = withAuth(async ({ userId, req }) => {
  const { password } = await parseBody(req, deleteAccountSchema);
  await deleteAccount(userId, password);
  return ok({ deleted: true });
}, { limit: "auth" });
