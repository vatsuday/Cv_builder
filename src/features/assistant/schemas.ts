import { z } from "zod";

export const sendMessageSchema = z.object({
  content: z.string().trim().min(1, "Type a message").max(8000, "Message is too long (max 8,000 characters)"),
  resumeId: z.string().optional(),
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
  "Why is my ATS score low?",
  "Improve this experience bullet: ",
  "Is my professional summary strong enough?",
  "Which template should I use for an ATS-screened job?",
  "Make this project description stronger: ",
];
