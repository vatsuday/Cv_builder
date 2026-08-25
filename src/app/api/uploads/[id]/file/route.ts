import { withAuth } from "@/server/api";
import { getOriginalFile } from "@/features/upload/service";

export const runtime = "nodejs";

/** Download the original uploaded document (owner only). */
export const GET = withAuth(async ({ userId, params }) => {
  const { meta, data } = await getOriginalFile(userId, params.id);
  const name = meta.originalName.replace(/[^\w.\- ]+/g, "").trim() || "resume";
  return new Response(new Uint8Array(data), {
    headers: { "Content-Type": meta.mimeType, "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
});
