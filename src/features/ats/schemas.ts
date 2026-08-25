import { z } from "zod";
import type { AtsResult, ParsedJob } from "./analyze";

// Browser-safe: no DB imports here.
export const analyzeSchema = z.object({
  resumeId: z.string().min(1, "Choose a resume"),
  jobTitle: z.string().trim().max(150).default(""),
  company: z.string().trim().max(150).default(""),
  jobText: z.string().trim().min(80, "Paste the full job description (at least 80 characters)").max(20_000, "Job description is too long (max 20,000 characters)"),
});
export type AnalyzeInput = z.infer<typeof analyzeSchema>;

export interface AtsAnalysisView {
  id: string;
  createdAt: Date | string;
  score: number;
  resume: { id: string; title: string } | null;
  job: { id: string; title: string; company: string } | null;
  result: AtsResult;
  parsedJob: ParsedJob;
}
