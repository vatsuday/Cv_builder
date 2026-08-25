import type { ResumeContent } from "@/features/resume/content";
import { contentToText } from "@/features/resume/content";
import { estimateTokens } from "@/lib/ai/provider";

/* Builds the minimal resume context sent to the model. Includes the header name/title but is
   otherwise the resume text the user themselves wrote. */

const MAX_TOKENS = 3000;

export function buildResumeContext(title: string, content: ResumeContent): string {
  const text = contentToText(content);
  const header = `Resume: ${title}\nName: ${content.header.name || "(not set)"}\nTarget title: ${content.header.title || "(not set)"}\n`;
  return trimTo(header + text, MAX_TOKENS);
}

export function trimTo(text: string, maxTokens = 3000): string {
  const max = maxTokens * 4;
  return text.length > max ? `${text.slice(0, max)}\n[…truncated]` : text;
}

export function trimDocument(text: string, maxTokens = 3000): string {
  return trimTo(text, maxTokens);
}

export const contextTokens = (s: string) => estimateTokens(s);
