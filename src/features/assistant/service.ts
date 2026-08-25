import { db } from "@/lib/db";
import { AppError, notFound } from "@/lib/errors";
import { runAi, isMockProvider } from "@/lib/ai";
import type { AiMessage } from "@/lib/ai/provider";
import { estimateTokens } from "@/lib/ai/provider";
import { getResume } from "@/features/resume/service";
import { latestAnalysis } from "@/features/ats/content-service";
import { buildResumeContext, trimDocument } from "./context";
import { chatSystemPrompt, improveSystemPrompt } from "./prompts";
import type { ImproveInput, ImproveResult, SendMessageInput } from "./schemas";

const MAX_CONVERSATIONS = 50;
const HISTORY_MESSAGES = 20;
const HISTORY_TOKENS = 6000;

// ---------- conversations ----------
export async function listConversations(userId: string) {
  return db.aiConversation.findMany({ where: { userId }, orderBy: { updatedAt: "desc" }, take: MAX_CONVERSATIONS, select: { id: true, title: true, updatedAt: true } });
}

export async function createConversation(userId: string) {
  const count = await db.aiConversation.count({ where: { userId } });
  if (count >= MAX_CONVERSATIONS) {
    // Drop the oldest to keep storage bounded.
    const oldest = await db.aiConversation.findFirst({ where: { userId }, orderBy: { updatedAt: "asc" }, select: { id: true } });
    if (oldest) await db.aiConversation.delete({ where: { id: oldest.id } });
  }
  return db.aiConversation.create({ data: { userId }, select: { id: true, title: true, updatedAt: true } });
}

export async function getConversation(userId: string, id: string) {
  const c = await db.aiConversation.findFirst({ where: { id, userId }, include: { messages: { orderBy: { createdAt: "asc" }, select: { id: true, role: true, content: true, createdAt: true } } } });
  if (!c) throw notFound("Conversation");
  return c;
}

export async function renameConversation(userId: string, id: string, title: string) {
  await getConversation(userId, id);
  return db.aiConversation.update({ where: { id }, data: { title }, select: { id: true, title: true, updatedAt: true } });
}

export async function deleteConversation(userId: string, id: string) {
  const res = await db.aiConversation.deleteMany({ where: { id, userId } });
  if (res.count === 0) throw notFound("Conversation");
}

// ---------- chat ----------
/** The active resume becomes the assistant's grounding context, plus its latest ATS analysis. */
async function resumeContextFor(userId: string, input: SendMessageInput): Promise<{ context: string; attachments: { label: string; text: string }[] }> {
  if (!input.resumeId) return { context: "The user hasn't selected a resume. Ask them to upload or open one for specific help.", attachments: [] };
  const resume = await getResume(userId, input.resumeId);
  const analysis = await latestAnalysis(userId, input.resumeId).catch(() => null);
  const attachments: { label: string; text: string }[] = [];
  if (analysis) {
    const a = analysis.analysis;
    attachments.push({ label: "Latest ATS analysis of this resume", text: trimDocument(`Score ${a.score}/100. Breakdown: ${Object.entries(a.breakdown).map(([k, v]) => `${k} ${v}%`).join(", ")}.\nTop issues:\n${a.improve.map((m) => `- ${m}`).join("\n")}`, 800) });
  }
  return { context: buildResumeContext(resume.title, resume.content), attachments };
}

/** Persist the user message, stream the assistant reply, persist it. Returns the stored assistant message. */
export async function sendMessage(userId: string, conversationId: string, input: SendMessageInput, onDelta: (t: string) => void, signal?: AbortSignal) {
  const conv = await getConversation(userId, conversationId);
  const { context, attachments } = await resumeContextFor(userId, input);

  await db.aiMessage.create({ data: { conversationId, role: "user", content: input.content } });
  if (conv.messages.length === 0) {
    await db.aiConversation.update({ where: { id: conversationId }, data: { title: input.content.slice(0, 60).replace(/\s+/g, " ") } });
  }

  // Recent history within a token budget (most recent first, then reversed).
  const history: AiMessage[] = [];
  let budget = HISTORY_TOKENS;
  for (const m of [...conv.messages].reverse().slice(0, HISTORY_MESSAGES)) {
    const cost = estimateTokens(m.content);
    if (cost > budget) break;
    budget -= cost;
    history.unshift({ role: m.role as AiMessage["role"], content: m.content });
  }
  // Providers require alternating roles starting with user; drop a leading assistant message.
  while (history[0]?.role === "assistant") history.shift();
  history.push({ role: "user", content: input.content });

  let text = "";
  try {
    const res = await runAi({ userId, feature: "chat", system: chatSystemPrompt(context, attachments), messages: history, onDelta: (t) => { text += t; onDelta(t); }, signal });
    text = res.text || text;
  } catch (e) {
    // Keep whatever streamed before the failure so the user doesn't lose it.
    if (text.trim()) await db.aiMessage.create({ data: { conversationId, role: "assistant", content: text } });
    throw e;
  }
  const saved = await db.aiMessage.create({ data: { conversationId, role: "assistant", content: text }, select: { id: true, role: true, content: true, createdAt: true } });
  await db.aiConversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } });
  return saved;
}

// ---------- improve ----------
export async function improveText(userId: string, input: ImproveInput): Promise<ImproveResult> {
  const res = await runAi({ userId, feature: "improve", system: improveSystemPrompt(input.kind), messages: [{ role: "user", content: input.text }] });
  let parsed: { improved?: unknown; why?: unknown } = {};
  try { parsed = JSON.parse(res.text.match(/\{[\s\S]*\}/)?.[0] ?? "{}"); } catch { /* fallthrough */ }
  const improved = typeof parsed.improved === "string" ? parsed.improved.trim() : "";
  if (!improved) throw new AppError("AI_UNAVAILABLE", "The AI couldn't produce a suggestion. Please try again.");
  const why = Array.isArray(parsed.why) ? parsed.why.filter((w): w is string => typeof w === "string").slice(0, 5) : [];
  return { original: input.text, improved, why, offline: isMockProvider() };
}
