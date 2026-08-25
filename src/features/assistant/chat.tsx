"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, Plus, Send, Square, Trash2, MessageSquare, Menu } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Alert, Badge } from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/ui/dialog";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { SUGGESTED_PROMPTS, type ChatMessage, type ConversationSummary } from "./schemas";

interface Usage { provider: string; dailyLimit: number; usedToday: number }
interface Props { conversations: ConversationSummary[]; initialMessages: ChatMessage[]; resumes: { id: string; title: string }[]; jobs: { id: string; title: string; company: string }[]; usage: Usage }

/** Minimal, safe markdown: paragraphs, bullet lists, **bold**. No HTML injection. */
function renderMarkdown(text: string) {
  const blocks = text.split(/\n{2,}/);
  return blocks.map((b, i) => {
    const lines = b.split("\n");
    if (lines.every((l) => /^\s*[-*•]\s+/.test(l))) {
      return <ul key={i} className="my-2 list-disc space-y-1 pl-5">{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*[-*•]\s+/, ""))}</li>)}</ul>;
    }
    if (lines.every((l) => /^\s*\d+[.)]\s+/.test(l))) {
      return <ol key={i} className="my-2 list-decimal space-y-1 pl-5">{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*\d+[.)]\s+/, ""))}</li>)}</ol>;
    }
    return <p key={i} className="my-2 whitespace-pre-wrap">{lines.map((l, j) => <span key={j}>{inline(l)}{j < lines.length - 1 && <br />}</span>)}</p>;
  });
}
function inline(s: string) {
  const parts = s.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) => (p.startsWith("**") && p.endsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : <span key={i}>{p}</span>));
}

export function Chat({ conversations: initial, initialMessages, resumes, jobs, usage: initialUsage }: Props) {
  const [conversations, setConversations] = useState(initial);
  const [activeId, setActiveId] = useState<string | null>(initial[0]?.id ?? null);
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [loadingConv, setLoadingConv] = useState(false);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resumeId, setResumeId] = useState("");
  const [jobId, setJobId] = useState("");
  const [usage, setUsage] = useState(initialUsage);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const seq = useRef(0);

  async function selectConversation(id: string) {
    setActiveId(id);
    setDrawer(false);
    setLoadingConv(true);
    try { setMessages((await apiJson.get<{ messages: ChatMessage[] }>(`/api/ai/conversations/${id}`)).messages); }
    catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't load conversation."); }
    finally { setLoadingConv(false); }
  }

  useEffect(() => { bottomRef.current?.scrollIntoView({ block: "end" }); }, [messages, streaming]);

  async function newConversation() {
    try {
      const c = await apiJson.post<ConversationSummary>("/api/ai/conversations", {});
      setConversations((cs) => [c, ...cs]);
      setActiveId(c.id);
      setMessages([]);
      setDrawer(false);
    } catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't start a conversation."); }
  }

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || streaming) return;
    if (content.length > 8000) { setError("Message is too long (max 8,000 characters)."); return; }
    setError(null);
    let convId = activeId;
    if (!convId) {
      try { const c = await apiJson.post<ConversationSummary>("/api/ai/conversations", {}); setConversations((cs) => [c, ...cs]); setActiveId(c.id); convId = c.id; }
      catch (e) { setError(e instanceof ApiClientError ? e.message : "Couldn't start a conversation."); return; }
    }
    setInput("");
    seq.current += 1;
    const userMsg: ChatMessage = { id: `tmp-u-${seq.current}`, role: "user", content, createdAt: "" };
    const draft: ChatMessage = { id: `tmp-a-${seq.current}`, role: "assistant", content: "", createdAt: "" };
    setMessages((m) => [...m, userMsg, draft]);
    setStreaming(true);
    const ac = new AbortController();
    abortRef.current = ac;
    try {
      const res = await fetch(`/api/ai/conversations/${convId}/messages`, {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: ac.signal,
        body: JSON.stringify({ content, resumeId: resumeId || undefined, jobId: jobId || undefined }),
      });
      if (!res.ok || !res.body) {
        let msg = "The AI couldn't reply. Please try again.";
        try { msg = (await res.json()).error?.message ?? msg; } catch { /* ignore */ }
        throw new Error(msg);
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        const errMatch = acc.match(/\n?\[\[error:([^\]]*)\]\]\s*$/);
        const visible = errMatch ? acc.slice(0, errMatch.index) : acc;
        setMessages((m) => m.map((x) => (x.id === draft.id ? { ...x, content: visible } : x)));
        if (errMatch) setError(errMatch[1]);
      }
      if (messages.length === 0) setConversations((cs) => cs.map((c) => (c.id === convId ? { ...c, title: content.slice(0, 60) } : c)));
      setUsage((u) => ({ ...u, usedToday: u.usedToday + 1 }));
    } catch (e) {
      if ((e as Error).name === "AbortError") { /* user stopped */ }
      else setError((e as Error).message || "Network problem. Check your connection and try again.");
    } finally {
      setStreaming(false);
      abortRef.current = null;
      setMessages((m) => m.filter((x) => !(x.id === draft.id && x.content === "")));
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    try {
      await apiJson.del(`/api/ai/conversations/${deleting}`);
      setConversations((cs) => cs.filter((c) => c.id !== deleting));
      if (activeId === deleting) { setActiveId(null); setMessages([]); }
    } catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't delete."); }
    finally { setDeleting(null); }
  }

  const sidebar = (
    <div className="flex h-full flex-col">
      <Button onClick={newConversation} className="mb-3 w-full"><Plus /> New conversation</Button>
      <ul className="flex-1 space-y-0.5 overflow-y-auto">
        {conversations.length === 0 && <li className="px-2 text-xs text-muted-foreground">No conversations yet.</li>}
        {conversations.map((c) => (
          <li key={c.id} className={cn("group flex items-center gap-1 rounded-md text-sm", c.id === activeId ? "bg-accent text-accent-foreground" : "hover:bg-muted")}>
            <button type="button" onClick={() => void selectConversation(c.id)} className="min-w-0 flex-1 truncate px-2 py-1.5 text-left" aria-current={c.id === activeId ? "true" : undefined}>{c.title}</button>
            <Button size="icon" variant="ghost" className="size-7 shrink-0 opacity-60 hover:opacity-100" onClick={() => setDeleting(c.id)} aria-label={`Delete conversation ${c.title}`}><Trash2 className="size-3.5" /></Button>
          </li>
        ))}
      </ul>
      <p className="mt-3 border-t pt-2 text-xs text-muted-foreground">AI today: {usage.usedToday}/{usage.dailyLimit}{usage.provider === "mock" && " · offline mode"}</p>
    </div>
  );

  return (
    <div className="flex h-[calc(100dvh-7.5rem)] gap-4">
      <aside className="hidden w-64 shrink-0 rounded-xl border bg-card p-3 lg:block">{sidebar}</aside>
      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDrawer(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-card p-3 shadow-xl" role="dialog" aria-label="Conversations">{sidebar}</aside>
        </div>
      )}

      <section className="flex min-w-0 flex-1 flex-col rounded-xl border bg-card">
        <header className="flex items-center gap-2 border-b px-3 py-2">
          <Button size="icon" variant="ghost" className="lg:hidden" onClick={() => setDrawer(true)} aria-label="Open conversations"><Menu /></Button>
          <Bot className="size-5 text-primary" aria-hidden />
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">CareerAI</p><p className="truncate text-xs text-muted-foreground">Grounded in your profile. Never invents facts.</p></div>
          {usage.provider === "mock" && <Badge variant="warning">Offline mode</Badge>}
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-4" aria-live="polite">
          {loadingConv ? <p className="text-sm text-muted-foreground">Loading…</p> : messages.length === 0 ? (
            <div className="mx-auto max-w-xl py-8 text-center">
              <MessageSquare className="mx-auto mb-3 size-8 text-muted-foreground" />
              <h2 className="text-lg font-semibold">What would you like help with?</h2>
              <p className="mt-1 text-sm text-muted-foreground">Resume, job fit, skills to learn, interview prep, LinkedIn — ask anything about your career.</p>
              <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                {SUGGESTED_PROMPTS.map((p) => (
                  <li key={p}><button type="button" onClick={() => (p.endsWith(": ") ? setInput(p) : send(p))} className="w-full rounded-lg border p-3 text-left text-sm hover:bg-muted">{p}</button></li>
                ))}
              </ul>
            </div>
          ) : (
            <ul className="mx-auto max-w-3xl space-y-4">
              {messages.map((m) => (
                <li key={m.id} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                  <div className={cn("max-w-[85%] rounded-2xl px-4 py-2 text-sm", m.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted")} data-role={m.role}>
                    {m.role === "assistant" ? (m.content ? renderMarkdown(m.content) : <span className="inline-flex gap-1 py-1" aria-label="Thinking"><span className="size-1.5 animate-bounce rounded-full bg-muted-foreground" /><span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:120ms]" /><span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:240ms]" /></span>) : <p className="whitespace-pre-wrap">{m.content}</p>}
                  </div>
                </li>
              ))}
              <div ref={bottomRef} />
            </ul>
          )}
        </div>

        <footer className="border-t p-3">
          {error && <Alert variant="destructive" className="mb-2 py-2 text-xs">{error} <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => setError(null)}>Dismiss</Button></Alert>}
          <div className="mb-2 flex flex-wrap gap-2 text-xs">
            <select aria-label="Attach resume" value={resumeId} onChange={(e) => setResumeId(e.target.value)} className="h-8 rounded-md border bg-card px-2">
              <option value="">No resume attached</option>{resumes.map((r) => <option key={r.id} value={r.id}>Resume: {r.title}</option>)}
            </select>
            <select aria-label="Attach job description" value={jobId} onChange={(e) => setJobId(e.target.value)} className="h-8 max-w-[240px] rounded-md border bg-card px-2">
              <option value="">No job attached</option>{jobs.map((j) => <option key={j.id} value={j.id}>Job: {j.title}{j.company ? ` · ${j.company}` : ""}</option>)}
            </select>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="flex items-end gap-2">
            <Textarea
              aria-label="Message"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
              placeholder="Ask CareerAI… (Enter to send, Shift+Enter for a new line)"
              rows={2}
              className="min-h-[44px] flex-1 resize-none"
              maxLength={8000}
              disabled={streaming}
            />
            {streaming ? (
              <Button type="button" variant="outline" onClick={() => abortRef.current?.abort()} aria-label="Stop generating"><Square /> Stop</Button>
            ) : (
              <Button type="submit" disabled={!input.trim()} aria-label="Send message"><Send /> Send</Button>
            )}
          </form>
          <p className="mt-1 text-[11px] text-muted-foreground">{input.length}/8000 · AI suggestions never change your profile or resumes automatically.</p>
        </footer>
      </section>

      <ConfirmDialog open={Boolean(deleting)} onOpenChange={(o) => !o && setDeleting(null)} title="Delete this conversation?" description="Its messages will be permanently removed." onConfirm={confirmDelete} />
    </div>
  );
}
