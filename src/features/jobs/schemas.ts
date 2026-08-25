import { z } from "zod";
import type { AtsResult, ParsedJob } from "@/features/ats/analyze";

export const matchSchema = z.object({
  jobTitle: z.string().trim().max(150).default(""),
  company: z.string().trim().max(150).default(""),
  url: z.string().trim().max(500).default("").refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Enter a valid URL"),
  jobText: z.string().trim().min(80, "Paste the full job description (at least 80 characters)").max(20_000, "Job description is too long"),
});
export type MatchInput = z.infer<typeof matchSchema>;

export interface ResumeRank { id: string; title: string; score: number }

export interface JobMatchView {
  id: string;
  createdAt: Date | string;
  score: number;
  job: { id: string; title: string; company: string; url: string };
  parsedJob: ParsedJob;
  result: AtsResult;               // profile-wide analysis
  resumes: ResumeRank[];           // best resume first
  skillsToLearn: { name: string; required: boolean }[];
  resumeChanges: string[];
  profileChanges: string[];
  linkedinChanges: string[];
}
