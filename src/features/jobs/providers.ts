import { logger } from "@/lib/logger";
import type { JobListing, JobSource } from "./types";

/* Free, key-less job feeds. Each provider maps its own payload to JobListing and swallows
   failures (a dead feed must not blank the page). Results are cached in-memory per query. */

const FETCH_TIMEOUT_MS = 8000;
const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_PER_PROVIDER = 60;

export interface JobQuery { search: string; location?: string }

const cache = new Map<string, { at: number; jobs: JobListing[] }>();

const decodeEntities = (s: string) =>
  s.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;|&rsquo;|&lsquo;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, "&");

/** HTML → readable text. Entities are decoded first because some feeds ship escaped markup (`&lt;p&gt;`). */
export function stripHtml(html: string): string {
  return decodeEntities(html)
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|li|div|h\d|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
}

async function getJson(url: string): Promise<unknown> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { accept: "application/json", "user-agent": "CareerOS/0.1 (+jobs)" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

const str = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
const arr = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);

// ---------- Remotive (remote-only tech jobs) ----------
async function remotive(q: JobQuery): Promise<JobListing[]> {
  const url = `https://remotive.com/api/remote-jobs?limit=${MAX_PER_PROVIDER}&search=${encodeURIComponent(q.search)}`;
  const json = (await getJson(url)) as { jobs?: Record<string, unknown>[] };
  return (json.jobs ?? []).map((j) => {
    const externalId = str(j.id);
    return {
      key: `remotive:${externalId}`, source: "remotive" as const, externalId,
      title: str(j.title), company: str(j.company_name), location: str(j.candidate_required_location) || "Remote", remote: true,
      url: str(j.url), tags: arr(j.tags), description: stripHtml(str(j.description)).slice(0, 6000),
      salary: str(j.salary), jobType: str(j.job_type).replace(/_/g, " "), publishedAt: str(j.publication_date) || null,
    };
  }).filter((j) => j.externalId && j.url);
}

// ---------- Arbeitnow (Europe-heavy, many remote) ----------
async function arbeitnow(q: JobQuery): Promise<JobListing[]> {
  const url = `https://www.arbeitnow.com/api/job-board-api?search=${encodeURIComponent(q.search)}`;
  const json = (await getJson(url)) as { data?: Record<string, unknown>[] };
  return (json.data ?? []).slice(0, MAX_PER_PROVIDER).map((j) => {
    const externalId = str(j.slug);
    const created = typeof j.created_at === "number" ? new Date(j.created_at * 1000).toISOString() : null;
    return {
      key: `arbeitnow:${externalId}`, source: "arbeitnow" as const, externalId,
      title: str(j.title), company: str(j.company_name), location: str(j.location), remote: j.remote === true,
      url: str(j.url), tags: [...arr(j.tags), ...arr(j.job_types)], description: stripHtml(str(j.description)).slice(0, 6000),
      salary: "", jobType: arr(j.job_types).join(", "), publishedAt: created,
    };
  }).filter((j) => j.externalId && j.url);
}

// ---------- Offline fixture (JOBS_MOCK=1 / tests) ----------
export const MOCK_JOBS: JobListing[] = [
  { key: "mock:1", source: "mock", externalId: "1", title: "Backend Developer (Java / Spring Boot)", company: "Acme Cloud", location: "Remote", remote: true, url: "https://example.com/jobs/1", tags: ["java", "spring"], description: "We need a backend developer with Java, Spring Boot, PostgreSQL and Docker. Kubernetes and Kafka are a plus. 2+ years experience required.", salary: "", jobType: "full time", publishedAt: null },
  { key: "mock:2", source: "mock", externalId: "2", title: "Frontend Engineer", company: "Pixel Labs", location: "Berlin, Germany", remote: false, url: "https://example.com/jobs/2", tags: ["react"], description: "React, TypeScript, Next.js and Tailwind CSS. Experience with Jest and Playwright preferred.", salary: "€60k–€75k", jobType: "full time", publishedAt: null },
  { key: "mock:3", source: "mock", externalId: "3", title: "Data Scientist", company: "Insight AI", location: "Remote", remote: true, url: "https://example.com/jobs/3", tags: ["python", "ml"], description: "Python, Pandas, scikit-learn, Machine Learning and Statistics. SQL required.", salary: "", jobType: "contract", publishedAt: null },
  { key: "mock:4", source: "mock", externalId: "4", title: "DevOps Engineer", company: "ShipIt", location: "Bengaluru, India", remote: false, url: "https://example.com/jobs/4", tags: ["aws"], description: "AWS, Terraform, Docker, Kubernetes, CI/CD and Linux. Java or Python scripting a plus.", salary: "", jobType: "full time", publishedAt: null },
];

const PROVIDERS: Record<Exclude<JobSource, "mock">, (q: JobQuery) => Promise<JobListing[]>> = { remotive, arbeitnow };

export function jobsMockEnabled() {
  return process.env.JOBS_MOCK === "1" || process.env.NODE_ENV === "test";
}

/** Fetch from every provider in parallel; a failing provider just contributes nothing. */
export async function fetchJobs(q: JobQuery): Promise<{ jobs: JobListing[]; sources: Record<string, "ok" | "error"> }> {
  if (jobsMockEnabled()) return { jobs: MOCK_JOBS, sources: { mock: "ok" } };

  const search = q.search.trim().toLowerCase();
  const cacheKey = `${search}|${(q.location ?? "").trim().toLowerCase()}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return { jobs: hit.jobs, sources: Object.fromEntries(Object.keys(PROVIDERS).map((k) => [k, "ok"])) };

  const names = Object.keys(PROVIDERS) as (keyof typeof PROVIDERS)[];
  const settled = await Promise.allSettled(names.map((n) => PROVIDERS[n](q)));
  const sources: Record<string, "ok" | "error"> = {};
  const jobs: JobListing[] = [];
  settled.forEach((r, i) => {
    if (r.status === "fulfilled") { sources[names[i]] = "ok"; jobs.push(...r.value); }
    else { sources[names[i]] = "error"; logger.warn({ provider: names[i], err: String(r.reason) }, "Job feed failed"); }
  });

  const loc = (q.location ?? "").trim().toLowerCase();
  const filtered = loc ? jobs.filter((j) => j.location.toLowerCase().includes(loc) || (loc === "remote" && j.remote)) : jobs;
  if (jobs.length) cache.set(cacheKey, { at: Date.now(), jobs: filtered });
  return { jobs: filtered, sources };
}
