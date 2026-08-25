import { HONESTY_RULES } from "@/features/assistant/prompts";
import type { LetterLength } from "./schemas";

const LENGTH_GUIDE: Record<LetterLength, string> = {
  short: "About 150 words in 2 short paragraphs.",
  standard: "About 250 words in 3–4 paragraphs.",
  detailed: "About 400 words in 4–5 paragraphs, with one paragraph on a specific project or achievement.",
};

export function coverLetterSystemPrompt(profileContext: string, jobTitle: string, company: string, jobText: string, length: LetterLength, resumeText?: string) {
  return `MODE: cover-letter
You write a professional cover letter for the user applying to "${jobTitle}" at ${company}.
Use ONLY facts from the user's profile${resumeText ? " and their resume" : ""} below. Connect their real experience to what the job asks for.
${HONESTY_RULES}
Style: ${LENGTH_GUIDE[length]} Plain text, no markdown, no placeholders like [Company]. Start with "Dear Hiring Manager," (or the hiring team) and end with a sign-off using the user's name. Do not include addresses or dates.
If the profile lacks something the job requires, do not claim it — either omit it or express genuine interest in learning it.

User profile:
${profileContext}
${resumeText ? `\nUser's resume:\n${resumeText}` : ""}

Job description (${jobTitle} at ${company}):
${jobText}`;
}
