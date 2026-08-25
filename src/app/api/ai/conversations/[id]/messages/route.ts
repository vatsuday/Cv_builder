import { withAuth, parseBody } from "@/server/api";
import { sendMessageSchema } from "@/features/assistant/schemas";
import { sendMessage } from "@/features/assistant/service";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";

/* Streams the assistant reply as plain-text chunks. Any failure (before or during the stream)
   is appended as a single sentinel line `[[error:<friendly message>]]` so the client can show it
   and keep whatever text already arrived. Validation/auth failures still use the JSON envelope. */
export const POST = withAuth(async ({ userId, req, params }) => {
  const input = await parseBody(req, sendMessageSchema);
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const push = (t: string) => controller.enqueue(encoder.encode(t));
      try {
        await sendMessage(userId, params.id, input, push, req.signal);
      } catch (e) {
        const msg = e instanceof AppError ? e.message : "The AI couldn't complete this reply. Please try again.";
        if (!(e instanceof AppError)) logger.error({ err: e }, "chat stream failed");
        try { push(`\n[[error:${msg}]]`); } catch { /* client gone */ }
      } finally {
        try { controller.close(); } catch { /* already closed */ }
      }
    },
  });

  return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
}, { limit: "ai" });
