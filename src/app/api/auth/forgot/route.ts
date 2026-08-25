import { NextRequest } from "next/server";
import { ok, fail, parseBody } from "@/server/api";
import { forgotSchema, requestPasswordReset } from "@/features/auth/reset";
import { AppError } from "@/lib/errors";
import { rateLimit, LIMITS } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
    const rl = rateLimit(`forgot:${ip}`, LIMITS.auth.limit, LIMITS.auth.windowMs);
    if (!rl.ok) throw new AppError("RATE_LIMITED", `Too many attempts. Try again in ${rl.retryAfterSec}s.`);
    const { email } = await parseBody(req, forgotSchema);
    const proto = req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol.replace(":", "");
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "localhost:3000";
    const res = await requestPasswordReset(email, `${proto}://${host}`);
    return ok({ sent: true, ...(res.echo ? { devLink: res.echo } : {}) });
  } catch (err) {
    return fail(err);
  }
}
