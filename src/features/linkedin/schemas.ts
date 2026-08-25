import { z } from "zod";

export const linkedinSchema = z.object({
  headline: z.string().trim().max(220, "LinkedIn headlines are limited to 220 characters").default(""),
  about: z.string().trim().max(2600, "LinkedIn About is limited to 2,600 characters").default(""),
  customUrl: z.string().trim().max(200).default("").refine((v) => v === "" || /^https?:\/\/(www\.)?linkedin\.com\/in\/[\w-]+\/?$/i.test(v), "Use the format https://linkedin.com/in/your-name"),
  skills: z.array(z.string().trim().min(1).max(80)).max(100).default([]),
  featured: z.array(z.string().trim().min(1).max(200)).max(20).default([]),
  openToWork: z.boolean().default(false),
});
export type LinkedinInput = z.infer<typeof linkedinSchema>;

export interface LinkedinCheck { key: string; label: string; ok: boolean; weight: number; advice: string; area: "headline" | "about" | "skills" | "experience" | "profile" }
export interface LinkedinAnalysis { score: number; checks: LinkedinCheck[]; areas: Record<LinkedinCheck["area"], number> }
