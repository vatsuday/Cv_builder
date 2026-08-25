"use client";

import type { ApiResponse } from "@/server/api";

export class ApiClientError extends Error {
  code: string;
  status: number;
  details?: unknown;
  constructor(code: string, message: string, status: number, details?: unknown) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

const FRIENDLY: Record<string, string> = {
  NETWORK: "You appear to be offline. Check your connection and try again.",
  TIMEOUT: "The request took too long. Please try again.",
};

/** Typed fetch wrapper for our JSON envelope. Throws ApiClientError with a user-safe message. */
export async function api<T>(path: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<T> {
  const { timeoutMs = 30_000, headers, body, ...rest } = init;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(path, {
      ...rest,
      body,
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...headers },
      signal: controller.signal,
      credentials: "same-origin",
    });
  } catch (e) {
    clearTimeout(timer);
    const isAbort = e instanceof DOMException && e.name === "AbortError";
    throw new ApiClientError(isAbort ? "TIMEOUT" : "NETWORK", FRIENDLY[isAbort ? "TIMEOUT" : "NETWORK"], 0);
  }
  clearTimeout(timer);

  let json: ApiResponse<T> | null = null;
  try {
    json = (await res.json()) as ApiResponse<T>;
  } catch {
    /* fallthrough */
  }
  if (!res.ok || !json || json.error) {
    const err = json?.error ?? { code: "INTERNAL_ERROR", message: "Something went wrong. Please try again." };
    if (res.status === 401 && typeof window !== "undefined") {
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload clears stale client state on session expiry
      window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
    }
    throw new ApiClientError(err.code, err.message, res.status, err.details);
  }
  return json.data;
}

export const apiJson = {
  get: <T>(p: string) => api<T>(p),
  post: <T>(p: string, b: unknown) => api<T>(p, { method: "POST", body: JSON.stringify(b) }),
  put: <T>(p: string, b: unknown) => api<T>(p, { method: "PUT", body: JSON.stringify(b) }),
  patch: <T>(p: string, b: unknown) => api<T>(p, { method: "PATCH", body: JSON.stringify(b) }),
  del: <T>(p: string) => api<T>(p, { method: "DELETE" }),
};
