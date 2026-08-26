import { z } from "zod";
import { APPLICATION_STATUSES } from "./types";

export const jobsQuerySchema = z.object({
  resumeId: z.string().trim().min(1).optional(),
  q: z.string().trim().max(80).optional(),
  location: z.string().trim().max(80).optional(),
});
export type JobsQuery = z.infer<typeof jobsQuerySchema>;

export const createApplicationSchema = z.object({
  resumeId: z.string().trim().min(1).optional(),
  source: z.enum(["remotive", "arbeitnow", "mock"]),
  externalId: z.string().trim().min(1).max(200),
  title: z.string().trim().min(1).max(200),
  company: z.string().trim().max(200).default(""),
  location: z.string().trim().max(200).default(""),
  url: z.string().trim().url().max(2000).refine((u) => /^https?:\/\//i.test(u), "Only http(s) links are allowed."),
  matchScore: z.number().int().min(0).max(100).default(0),
});
export type CreateApplicationInput = z.infer<typeof createApplicationSchema>;

export const updateApplicationSchema = z.object({
  status: z.enum(APPLICATION_STATUSES).optional(),
  notes: z.string().trim().max(2000).optional(),
});
export type UpdateApplicationInput = z.infer<typeof updateApplicationSchema>;
