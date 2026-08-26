/* Shared shapes for the Jobs feature. Listings come from free public feeds; nothing is stored
   until the user applies (then a JobApplication row records what they applied to and with which resume). */

export type JobSource = "remotive" | "arbeitnow" | "mock";

export interface JobListing {
  /** `${source}:${externalId}` — stable across refreshes so "Applied" can be marked. */
  key: string;
  source: JobSource;
  externalId: string;
  title: string;
  company: string;
  location: string;
  remote: boolean;
  url: string;
  tags: string[];
  /** Plain text (HTML stripped, trimmed) — used for skill detection and the card excerpt. */
  description: string;
  salary: string;
  jobType: string;
  publishedAt: string | null;
}

export interface MatchedJob extends JobListing {
  /** 0–100 fit score against the selected resume. */
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  titleMatch: boolean;
  applied: boolean;
}

export const APPLICATION_STATUSES = ["applied", "interviewing", "offer", "rejected", "withdrawn"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
