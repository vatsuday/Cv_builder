import { NextRequest } from "next/server";
import { ok, fail, parseBody } from "@/server/api";
import { resetSchema, resetPassword } from "@/features/auth/reset";
import { AppError } from "@/lib/errors";
import { rateLimit, LIMITS } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
    const rl = rateLimit(`reset:${ip}`, LIMITS.auth.limit, LIMITS.auth.windowMs);
    if (!rl.ok) throw new AppError("RATE_LIMITED", `Too many attempts. Try again in ${rl.retryAfterSec}s.`);
    const { email, token, password } = await parseBody(req, resetSchema);
    await resetPassword(email, token, password);
    return ok({ reset: true });
  } catch (err) {
    return fail(err);
  }
}
