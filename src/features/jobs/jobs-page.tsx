"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { Briefcase, ExternalLink, MapPin, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge, EmptyState, PageHeader, Skeleton } from "@/components/ui/primitives";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { APPLICATION_STATUSES, type ApplicationStatus, type MatchedJob } from "./types";
import type { JobsView } from "./service";

interface ResumeOpt { id: string; title: string; targetRole: string }
export interface ApplicationRow {
  id: string; resumeId: string | null; source: string; externalId: string; title: string; company: string; location: string; url: string;
  matchScore: number; status: string; notes: string; createdAt: string; updatedAt: string;
}

const STATUS_LABEL: Record<ApplicationStatus, string> = { applied: "Applied", interviewing: "Interviewing", offer: "Offer", rejected: "Rejected", withdrawn: "Withdrawn" };
const SOURCE_LABEL: Record<string, string> = { remotive: "Remotive", arbeitnow: "Arbeitnow", mock: "Sample" };

const fitVariant = (s: number): "success" | "warning" | "secondary" => (s >= 60 ? "success" : s >= 35 ? "warning" : "secondary");
const fitLabel = (s: number) => (s >= 60 ? "Strong fit" : s >= 35 ? "Possible fit" : "Stretch");

export function JobsPage({ resumes, initialView, initialApplications }: { resumes: ResumeOpt[]; initialView: JobsView | null; initialApplications: ApplicationRow[] }) {
  const [tab, setTab] = useState<"find" | "applied">("find");
  const [resumeId, setResumeId] = useState(resumes[0]?.id ?? "");
  const [q, setQ] = useState("");
  const [location, setLocation] = useState("");
  const [view, setView] = useState<JobsView | null>(initialView);
  const [loading, setLoading] = useState(false);
  const [applications, setApplications] = useState(initialApplications);
  const [applying, setApplying] = useState<string | null>(null);

  const load = useCallback(async (params: { resumeId: string; q: string; location: string }) => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (params.resumeId) sp.set("resumeId", params.resumeId);
      if (params.q) sp.set("q", params.q);
      if (params.location) sp.set("location", params.location);
      setView(await apiJson.get<JobsView>(`/api/jobs?${sp}`));
    } catch (e) {
      toast.error(e instanceof ApiClientError ? e.message : "Couldn't load jobs.");
    } finally {
      setLoading(false);
    }
  }, []);

  async function apply(job: MatchedJob) {
    setApplying(job.key);
    // Open synchronously so the browser doesn't treat it as a pop-up; then record the application.
    const win = window.open(job.url, "_blank", "noopener,noreferrer");
    try {
      const row = await apiJson.post<ApplicationRow>("/api/jobs/applications", {
        resumeId: resumeId || undefined, source: job.source, externalId: job.externalId, title: job.title, company: job.company, location: job.location, url: job.url, matchScore: job.score,
      });
      setApplications((list) => (list.some((a) => a.id === row.id) ? list : [row, ...list]));
      setView((v) => v && { ...v, jobs: v.jobs.map((j) => (j.key === job.key ? { ...j, applied: true } : j)) });
      toast.success(`Tracked your application to ${job.company || job.title}.`);
    } catch (e) {
      toast.error(e instanceof ApiClientError ? e.message : "Couldn't record the application.");
    } finally {
      setApplying(null);
      if (!win) toast.info("Pop-up blocked — use the 'Open listing' link.");
    }
  }

  async function setStatus(id: string, status: ApplicationStatus) {
    try {
      const row = await apiJson.patch<ApplicationRow>(`/api/jobs/applications/${id}`, { status });
      setApplications((list) => list.map((a) => (a.id === id ? row : a)));
    } catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't update."); }
  }

  async function remove(id: string) {
    try {
      await apiJson.del(`/api/jobs/applications/${id}`);
      setApplications((list) => list.filter((a) => a.id !== id));
      setView((v) => v && { ...v, jobs: v.jobs.map((j) => ({ ...j, applied: applications.some((a) => a.id !== id && `${a.source}:${a.externalId}` === j.key) })) });
    } catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't remove."); }
  }

  const feedDown = useMemo(() => Object.entries(view?.sources ?? {}).filter(([, s]) => s === "error").map(([n]) => SOURCE_LABEL[n] ?? n), [view]);

  if (resumes.length === 0) {
    return (<><PageHeader title="Jobs" description="Roles that fit your resume, ready to apply." /><EmptyState icon={Briefcase} title="Add a resume first" description="We match live job listings against the skills and target role in one of your resumes." action={<Button asChild><Link href="/resumes">Create or upload a resume</Link></Button>} /></>);
  }

  return (
    <>
      <PageHeader
        title="Jobs"
        description="Live listings ranked by how well they fit your resume. Apply opens the employer's page and keeps a record here."
        actions={
          <div className="flex gap-1 rounded-lg border bg-card p-1" role="tablist">
            <TabButton active={tab === "find"} onClick={() => setTab("find")}>Find jobs</TabButton>
            <TabButton active={tab === "applied"} onClick={() => setTab("applied")}>My applications{applications.length ? ` (${applications.length})` : ""}</TabButton>
          </div>
        }
      />

      {tab === "find" ? (
        <>
          <Card className="mb-4"><CardContent className="pt-5">
            <form className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); void load({ resumeId, q, location }); }}>
              <label className="flex flex-col gap-1 text-sm font-medium">Resume
                <select value={resumeId} onChange={(e) => { setResumeId(e.target.value); void load({ resumeId: e.target.value, q, location }); }} className="h-10 rounded-md border border-input bg-card px-3 text-sm font-normal">
                  {resumes.map((r) => <option key={r.id} value={r.id}>{r.title}{r.targetRole ? ` — ${r.targetRole}` : ""}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm font-medium">Keywords
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={view?.search ?? "e.g. backend java"} className="h-10 rounded-md border border-input bg-card px-3 text-sm font-normal" />
              </label>
              <label className="flex flex-col gap-1 text-sm font-medium">Location
                <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Remote, India, Berlin…" className="h-10 rounded-md border border-input bg-card px-3 text-sm font-normal" />
              </label>
              <Button type="submit" className="self-end" loading={loading}><Search className="size-4" /> Search</Button>
            </form>
            {view && (
              <p className="mt-3 text-xs text-muted-foreground">
                Matching against <strong>{view.profile.role || "no target role"}</strong> · {view.profile.skills.length} skills detected
                {view.profile.skills.length === 0 && <> — <Link className="underline" href={`/resumes/${resumeId}`}>add a skills section</Link> for better matches</>}
                {feedDown.length > 0 && <> · <span className="text-warning">{feedDown.join(", ")} feed unavailable right now</span></>}
              </p>
            )}
          </CardContent></Card>

          {loading && !view ? (
            <div className="grid gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-32" />)}</div>
          ) : view && view.jobs.length === 0 ? (
            <EmptyState icon={Briefcase} title="No listings found" description={`Nothing came back for "${view.search}". Try broader keywords or clear the location.`} />
          ) : (
            <div className={cn("grid gap-3", loading && "opacity-60")}>
              {view?.jobs.map((job) => <JobCard key={job.key} job={job} onApply={() => apply(job)} busy={applying === job.key} />)}
            </div>
          )}
        </>
      ) : (
        applications.length === 0 ? (
          <EmptyState icon={Briefcase} title="No applications yet" description="Jobs you apply to from the Find tab show up here so you can track their status." action={<Button onClick={() => setTab("find")}>Find jobs</Button>} />
        ) : (
          <div className="grid gap-3">
            {applications.map((a) => (
              <Card key={a.id}><CardContent className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <a href={a.url} target="_blank" rel="noopener noreferrer" className="font-medium hover:underline">{a.title}</a>
                    <Badge variant={fitVariant(a.matchScore)}>{a.matchScore}% fit</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{[a.company, a.location].filter(Boolean).join(" · ")} · via {SOURCE_LABEL[a.source] ?? a.source} · {new Date(a.createdAt).toLocaleDateString()}</p>
                </div>
                <div className="flex items-center gap-2">
                  <select value={a.status} onChange={(e) => setStatus(a.id, e.target.value as ApplicationStatus)} className="h-9 rounded-md border border-input bg-card px-2 text-sm" aria-label="Application status">
                    {APPLICATION_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                  </select>
                  <Button variant="ghost" size="icon" aria-label="Remove" onClick={() => remove(a.id)}><Trash2 className="size-4" /></Button>
                </div>
              </CardContent></Card>
            ))}
          </div>
        )
      )}
    </>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" role="tab" aria-selected={active} onClick={onClick} className={cn("rounded-md px-3 py-1.5 text-sm font-medium transition-colors", active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>{children}</button>;
}

function JobCard({ job, onApply, busy }: { job: MatchedJob; onApply: () => void; busy: boolean }) {
  const excerpt = job.description.slice(0, 260).replace(/\s+\S*$/, "") + (job.description.length > 260 ? "…" : "");
  return (
    <Card><CardContent className="pt-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold">{job.title}</h3>
            <Badge variant={fitVariant(job.score)}>{job.score}% · {fitLabel(job.score)}</Badge>
            {job.applied && <Badge variant="outline">Applied</Badge>}
          </div>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{job.company}</span>
            {job.location && <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{job.location}</span>}
            {job.jobType && <span>· {job.jobType}</span>}
            {job.salary && <span>· {job.salary}</span>}
            <span>· via {SOURCE_LABEL[job.source] ?? job.source}</span>
          </p>
          <p className="mt-2 text-sm text-muted-foreground">{excerpt}</p>
          {(job.matchedSkills.length > 0 || job.missingSkills.length > 0) && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {job.matchedSkills.map((s) => <Badge key={s} variant="success">{s}</Badge>)}
              {job.missingSkills.slice(0, 8).map((s) => <Badge key={s} variant="outline" title="Not found in your resume">{s}</Badge>)}
              {job.missingSkills.length > 8 && <span className="text-xs text-muted-foreground">+{job.missingSkills.length - 8} more</span>}
            </div>
          )}
        </div>
        <div className="flex shrink-0 gap-2 sm:flex-col">
          <Button onClick={onApply} loading={busy} variant={job.applied ? "outline" : "default"}>{job.applied ? "Apply again" : "Apply"} <ExternalLink className="size-4" /></Button>
          <Button asChild variant="ghost" size="sm"><a href={job.url} target="_blank" rel="noopener noreferrer">Open listing</a></Button>
        </div>
      </div>
    </CardContent></Card>
  );
}
