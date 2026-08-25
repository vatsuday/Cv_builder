import { z } from "zod";

export const STATUSES = [
  { id: "saved", label: "Saved", tone: "secondary" },
  { id: "applied", label: "Applied", tone: "default" },
  { id: "screening", label: "Screening", tone: "warning" },
  { id: "interview", label: "Interview", tone: "warning" },
  { id: "technical", label: "Technical Round", tone: "warning" },
  { id: "offer", label: "Offer", tone: "success" },
  { id: "rejected", label: "Rejected", tone: "destructive" },
  { id: "withdrawn", label: "Withdrawn", tone: "outline" },
] as const;
export type StatusId = (typeof STATUSES)[number]["id"];
const statusIds = STATUSES.map((s) => s.id) as [StatusId, ...StatusId[]];

const dateInput = z.string().trim().nullish().transform((v) => (v ? new Date(v) : null)).refine((d) => d === null || !Number.isNaN(d.getTime()), "Enter a valid date");

export const applicationSchema = z.object({
  company: z.string().trim().min(1, "Company is required").max(150),
  role: z.string().trim().min(1, "Role is required").max(150),
  jobUrl: z.string().trim().max(500).default("").refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Enter a valid URL"),
  status: z.enum(statusIds).default("saved"),
  appliedAt: dateInput,
  interviewAt: dateInput,
  notes: z.string().trim().max(5000).default(""),
  resumeId: z.string().nullish().transform((v) => v || null),
  coverLetterId: z.string().nullish().transform((v) => v || null),
});
export type ApplicationInput = z.infer<typeof applicationSchema>;

export interface ApplicationView {
  id: string; company: string; role: string; jobUrl: string; status: StatusId;
  appliedAt: string | null; interviewAt: string | null; notes: string;
  resume: { id: string; title: string } | null; coverLetter: { id: string; title: string } | null;
  createdAt: string; updatedAt: string;
}
