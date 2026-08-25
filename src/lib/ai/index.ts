import { db } from "@/lib/db";
import { env, aiEnabled } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import { rateLimit, LIMITS } from "@/lib/rate-limit";
import { AnthropicProvider } from "./anthropic";
import { MockProvider } from "./mock";
import { AiProviderError, type AiCompletion, type AiMessage, type AiProvider } from "./provider";

export type AiFeature = "chat" | "improve" | "cover-letter" | "linkedin" | "github" | "interview" | "career";

const MODEL_BY_FEATURE: Record<AiFeature, "default" | "fast"> = {
  chat: "default", improve: "fast", "cover-letter": "default", linkedin: "fast", github: "fast", interview: "default", career: "default",
};
const TIMEOUT_MS = 45_000;
const MAX_TOKENS: Record<AiFeature, number> = { chat: 1200, improve: 500, "cover-letter": 1200, linkedin: 800, github: 800, interview: 1500, career: 1500 };

let provider: AiProvider | null = null;
export function getProvider(): AiProvider {
  if (!provider) provider = aiEnabled ? new AnthropicProvider(env.ANTHROPIC_API_KEY) : new MockProvider();
  return provider;
}
export const isMockProvider = () => getProvider().name === "mock";

export interface RunOptions {
  userId: string;
  feature: AiFeature;
  system: string;
  messages: AiMessage[];
  onDelta?: (t: string) => void;
  signal?: AbortSignal;
  maxTokens?: number;
}

/** Daily quota from user settings; counts successful calls today. */
async function enforceQuota(userId: string) {
  const settings = await db.userSettings.upsert({ where: { userId }, create: { userId }, update: {}, select: { aiDailyLimit: true } });
  const dayStart = new Date(); dayStart.setUTCHours(0, 0, 0, 0);
  const used = await db.aiUsage.count({ where: { userId, ok: true, createdAt: { gte: dayStart } } });
  if (used >= settings.aiDailyLimit) throw new AppError("RATE_LIMITED", `You've reached today's AI limit (${settings.aiDailyLimit} requests). It resets at midnight UTC.`);
}

/** Central AI call: rate limit + quota + timeout + one retry + usage log. */
export async function runAi(opts: RunOptions): Promise<AiCompletion> {
  const rl = rateLimit(`ai:${opts.userId}`, LIMITS.ai.limit, LIMITS.ai.windowMs);
  if (!rl.ok) throw new AppError("RATE_LIMITED", `Too many AI requests. Please wait ${rl.retryAfterSec}s.`);
  await enforceQuota(opts.userId);

  const p = getProvider();
  const model = MODEL_BY_FEATURE[opts.feature] === "fast" ? env.AI_MODEL_FAST : env.AI_MODEL_DEFAULT;
  const req = { model, system: opts.system, messages: opts.messages, maxTokens: opts.maxTokens ?? MAX_TOKENS[opts.feature] };
  const started = Date.now();
  let attempt = 0;

  while (true) {
    attempt++;
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), TIMEOUT_MS);
    const onAbort = () => ac.abort();
    opts.signal?.addEventListener("abort", onAbort);
    try {
      const res = opts.onDelta ? await p.stream({ ...req, signal: ac.signal }, opts.onDelta) : await p.complete({ ...req, signal: ac.signal });
      await db.aiUsage.create({ data: { userId: opts.userId, feature: opts.feature, model: `${p.name}:${model}`, inputTokens: res.usage.inputTokens, outputTokens: res.usage.outputTokens, latencyMs: Date.now() - started, ok: true } });
      return res;
    } catch (e) {
      const retryable = e instanceof AiProviderError && e.retryable && attempt < 2 && !opts.signal?.aborted;
      logger.warn({ feature: opts.feature, attempt, retryable, err: (e as Error).message }, "ai call failed");
      if (retryable) { await new Promise((r) => setTimeout(r, 800)); continue; }
      await db.aiUsage.create({ data: { userId: opts.userId, feature: opts.feature, model: `${p.name}:${model}`, inputTokens: 0, outputTokens: 0, latencyMs: Date.now() - started, ok: false } }).catch(() => {});
      if (opts.signal?.aborted) throw new AppError("AI_UNAVAILABLE", "Generation stopped.");
      if (ac.signal.aborted) throw new AppError("AI_TIMEOUT", "The AI took too long to respond. Please try again.");
      if (e instanceof AiProviderError) throw new AppError("AI_UNAVAILABLE", e.message);
      throw e;
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onAbort);
    }
  }
}

export async function usageSummary(userId: string) {
  const dayStart = new Date(); dayStart.setUTCHours(0, 0, 0, 0);
  const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0);
  const [settings, today, month] = await Promise.all([
    db.userSettings.upsert({ where: { userId }, create: { userId }, update: {}, select: { aiDailyLimit: true } }),
    db.aiUsage.count({ where: { userId, ok: true, createdAt: { gte: dayStart } } }),
    db.aiUsage.aggregate({ where: { userId, createdAt: { gte: monthStart } }, _sum: { inputTokens: true, outputTokens: true }, _count: true }),
  ]);
  return { provider: getProvider().name, dailyLimit: settings.aiDailyLimit, usedToday: today, monthRequests: month._count, monthInputTokens: month._sum.inputTokens ?? 0, monthOutputTokens: month._sum.outputTokens ?? 0 };
}
