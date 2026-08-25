import { NextRequest, NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { auth } from "@/lib/auth";
import { AppError, unauthorized } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { rateLimit, LIMITS } from "@/lib/rate-limit";

export type ApiSuccess<T> = { data: T; error: null };
export type ApiFailure = { data: null; error: { code: string; message: string; details?: unknown } };
export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json<ApiSuccess<T>>({ data, error: null }, init);
}

export function fail(err: unknown) {
  if (err instanceof AppError) {
    return NextResponse.json<ApiFailure>(
      { data: null, error: { code: err.code, message: err.message, details: err.details } },
      { status: err.status },
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json<ApiFailure>(
      { data: null, error: { code: "VALIDATION_ERROR", message: "Some fields need attention.", details: err.flatten() } },
      { status: 400 },
    );
  }
  logger.error({ err }, "Unhandled API error");
  return NextResponse.json<ApiFailure>(
    { data: null, error: { code: "INTERNAL_ERROR", message: "Something went wrong. Please try again." } },
    { status: 500 },
  );
}

export interface Ctx {
  userId: string;
  req: NextRequest;
  params: Record<string, string>;
}

type Handler = (ctx: Ctx) => Promise<Response>;
type RouteArgs = { params: Promise<Record<string, string>> };

interface Options {
  limit?: keyof typeof LIMITS;
}

/** Wraps a route handler: enforces auth, rate limits, and maps errors to the JSON envelope. */
export function withAuth(handler: Handler, opts: Options = {}) {
  return async (req: NextRequest, args?: RouteArgs) => {
    try {
      const session = await auth();
      const userId = session?.user?.id;
      if (!userId) throw unauthorized();

      const { limit, windowMs } = LIMITS[opts.limit ?? "api"];
      const rl = rateLimit(`${opts.limit ?? "api"}:${userId}`, limit, windowMs);
      if (!rl.ok) {
        throw new AppError("RATE_LIMITED", `Too many requests. Please wait ${rl.retryAfterSec}s.`);
      }
      const params = args ? await args.params : {};
      return await handler({ userId, req, params });
    } catch (err) {
      return fail(err);
    }
  };
}

/** Parse + validate JSON body; throws ZodError (mapped to 400) on failure. */
export async function parseBody<T>(req: NextRequest, schema: ZodType<T>): Promise<T> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new AppError("VALIDATION_ERROR", "Request body must be valid JSON.");
  }
  return schema.parse(json);
}
