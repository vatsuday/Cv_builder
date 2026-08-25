import { withAuth } from "@/server/api";
import { exportUserData } from "@/features/settings/service";

export const GET = withAuth(async ({ userId }) => {
  const data = await exportUserData(userId);
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="careeros-export-${new Date().toISOString().slice(0, 10)}.json"`, "Cache-Control": "private, no-store" },
  });
}, { limit: "auth" });
