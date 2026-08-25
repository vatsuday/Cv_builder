import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { usageSummary } from "@/lib/ai";
import { getConversation, listConversations } from "@/features/assistant/service";
import { listResumes } from "@/features/resume/service";
import { Chat } from "@/features/assistant/chat";

export const metadata: Metadata = { title: "AI Assistant" };

export default async function AssistantPage() {
  const session = await auth();
  const userId = session!.user.id;
  const [conversations, resumes, jobs, usage] = await Promise.all([
    listConversations(userId),
    listResumes(userId),
    db.jobDescription.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 15, select: { id: true, title: true, company: true } }),
    usageSummary(userId),
  ]);
  const first = conversations[0] ? await getConversation(userId, conversations[0].id) : null;
  return (
    <Chat
      initialMessages={(first?.messages ?? []).map((m) => ({ id: m.id, role: m.role as "user" | "assistant", content: m.content, createdAt: m.createdAt.toISOString() }))}
      conversations={conversations.map((c) => ({ ...c, updatedAt: c.updatedAt.toISOString() }))}
      resumes={resumes.map((r) => ({ id: r.id, title: r.title }))}
      jobs={jobs}
      usage={usage}
    />
  );
}
