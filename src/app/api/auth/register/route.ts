import { NextRequest } from "next/server";
import { registerSchema } from "@/features/auth/schemas";
import { registerUser } from "@/features/auth/service";
import { ok, fail, parseBody } from "@/server/api";
import { AppError } from "@/lib/errors";
import { rateLimit, LIMITS } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
    const rl = rateLimit(`auth:${ip}`, LIMITS.auth.limit, LIMITS.auth.windowMs);
    if (!rl.ok) throw new AppError("RATE_LIMITED", `Too many attempts. Try again in ${rl.retryAfterSec}s.`);
    const input = await parseBody(req, registerSchema);
    const user = await registerUser(input);
    return ok(user, { status: 201 });
  } catch (err) {
    return fail(err);
  }
}
