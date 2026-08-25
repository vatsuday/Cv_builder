import { z } from "zod";

export const sendMessageSchema = z.object({
  content: z.string().trim().min(1, "Type a message").max(8000, "Message is too long (max 8,000 characters)"),
  resumeId: z.string().optional(),
  jobId: z.string().optional(),
});
export type SendMessageInput = z.infer<typeof sendMessageSchema>;

export const renameSchema = z.object({ title: z.string().trim().min(1).max(100) });

export const improveSchema = z.object({
  text: z.string().trim().min(3, "Nothing to improve yet").max(3000),
  kind: z.enum(["summary", "bullet", "description", "headline", "project"]).default("description"),
});
export type ImproveInput = z.infer<typeof improveSchema>;
export interface ImproveResult { original: string; improved: string; why: string[]; offline: boolean }

export interface ConversationSummary { id: string; title: string; updatedAt: string }
export interface ChatMessage { id: string; role: "user" | "assistant"; content: string; createdAt: string }

export const SUGGESTED_PROMPTS = [
  "Analyze my resume and tell me the top 3 things to fix",
  "How can I improve my LinkedIn headline and summary?",
  "What skills should I learn next for my target role?",
  "Prepare me for an interview based on my projects",
  "Am I ready for a backend developer role?",
  "Improve this project description: ",
];
