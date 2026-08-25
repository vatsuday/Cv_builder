import { z } from "zod";

export const LENGTHS = [
  { id: "short", label: "Short", hint: "~150 words, 2 paragraphs" },
  { id: "standard", label: "Standard", hint: "~250 words, 3–4 paragraphs" },
  { id: "detailed", label: "Detailed", hint: "~400 words, 4–5 paragraphs" },
] as const;
export type LetterLength = (typeof LENGTHS)[number]["id"];

export const generateSchema = z.object({
  jobTitle: z.string().trim().min(1, "Enter the job title").max(150),
  company: z.string().trim().min(1, "Enter the company").max(150),
  jobText: z.string().trim().min(80, "Paste the job description (at least 80 characters)").max(20_000),
  length: z.enum(["short", "standard", "detailed"]).default("standard"),
  resumeId: z.string().optional(),
});
export type GenerateInput = z.infer<typeof generateSchema>;

export const updateLetterSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  content: z.string().trim().min(1, "The letter can't be empty").max(12_000).optional(),
});

export interface CoverLetterView { id: string; title: string; length: string; content: string; jobId: string | null; createdAt: string; updatedAt: string; offline?: boolean }
