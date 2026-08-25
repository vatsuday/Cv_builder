import { db } from "@/lib/db";
import { AppError, notFound } from "@/lib/errors";
import { runAi, isMockProvider } from "@/lib/ai";
import type { AiMessage } from "@/lib/ai/provider";
import { estimateTokens } from "@/lib/ai/provider";
import { getFullProfile } from "@/features/profile/service";
import { getResumeData } from "@/features/resume/service";
import { resumeToPlainText } from "@/features/resume/build";
import { buildProfileContext, trimDocument } from "./context";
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
async function attachmentsFor(userId: string, input: SendMessageInput) {
  const out: { label: string; text: string }[] = [];
  if (input.resumeId) {
    const { resume, data } = await getResumeData(userId, input.resumeId);
    out.push({ label: `Resume "${resume.title}"`, text: trimDocument(resumeToPlainText(data)) });
  }
  if (input.jobId) {
    const job = await db.jobDescription.findFirst({ where: { id: input.jobId, userId }, select: { title: true, company: true, content: true } });
    if (!job) throw notFound("Job description");
    out.push({ label: `Job description: ${job.title}${job.company ? ` at ${job.company}` : ""}`, text: trimDocument(job.content) });
  }
  return out;
}

/** Persist the user message, stream the assistant reply, persist it. Returns the stored assistant message. */
export async function sendMessage(userId: string, conversationId: string, input: SendMessageInput, onDelta: (t: string) => void, signal?: AbortSignal) {
  const conv = await getConversation(userId, conversationId);
  const [profile, attachments] = await Promise.all([getFullProfile(userId), attachmentsFor(userId, input)]);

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
    const res = await runAi({ userId, feature: "chat", system: chatSystemPrompt(buildProfileContext(profile), attachments), messages: history, onDelta: (t) => { text += t; onDelta(t); }, signal });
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
