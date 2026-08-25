"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Target, Trash2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Alert, Badge, PageHeader, Progress } from "@/components/ui/primitives";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { cn, formatDate } from "@/lib/utils";
import { matchSchema, type JobMatchView, type MatchInput } from "./schemas";

interface HistoryRow { id: string; score: number; createdAt: string; jobTitle: string; company: string }

const LABELS = { keywordMatch: "Keywords", skillsMatch: "Skills", experienceMatch: "Experience", educationMatch: "Education", formatting: "Structure", projectRelevance: "Projects" } as const;

export function JobMatcher({ profileScore, history: initialHistory }: { profileScore: number; history: HistoryRow[] }) {
  const [result, setResult] = useState<JobMatchView | null>(null);
  const [history, setHistory] = useState(initialHistory);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.input<typeof matchSchema>, unknown, MatchInput>({ resolver: zodResolver(matchSchema), defaultValues: { jobTitle: "", company: "", url: "", jobText: "" } });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: MatchInput) {
    setError(null);
    try {
      const r = await apiJson.post<JobMatchView>("/api/jobs", values);
      setResult(r);
      setHistory((h) => [{ id: r.id, score: r.score, createdAt: String(r.createdAt), jobTitle: r.job.title, company: r.job.company }, ...h]);
      document.getElementById("job-result")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) { setError(e instanceof ApiClientError ? e.message : "Matching couldn't be completed. Please try again."); }
  }
  async function open(id: string) {
    try { setResult(await apiJson.get<JobMatchView>(`/api/jobs/${id}`)); document.getElementById("job-result")?.scrollIntoView({ behavior: "smooth" }); }
    catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't load this match."); }
  }
  async function remove(id: string) {
    try { await apiJson.del(`/api/jobs/${id}`); setHistory((h) => h.filter((x) => x.id !== id)); if (result?.id === id) setResult(null); }
    catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't delete."); }
  }

  return (
    <>
      <PageHeader title="Job Matcher" description="Paste a job description to see how your whole profile matches — and which of your resumes fits best." />
      {profileScore < 40 && (
        <Alert variant="warning" className="mb-4 flex items-start gap-2"><AlertTriangle className="size-4 shrink-0" /><span>Your profile is only {profileScore}% complete, so matches will look weaker than you are. <Link href="/profile" className="underline">Complete your profile</Link> first for accurate results.</span></Alert>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card>
            <CardContent className="pt-5">
              <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-3" noValidate>
                {error && <Alert variant="destructive" className="sm:col-span-3">{error}</Alert>}
                <FormField label="Job title" htmlFor="jobTitle" error={errors.jobTitle?.message} hint="Optional"><Input {...form.register("jobTitle")} /></FormField>
                <FormField label="Company" htmlFor="company" error={errors.company?.message}><Input {...form.register("company")} /></FormField>
                <FormField label="Job URL" htmlFor="url" error={errors.url?.message}><Input type="url" placeholder="https://" {...form.register("url")} /></FormField>
                <FormField label="Job description" htmlFor="jobText" error={errors.jobText?.message} required className="sm:col-span-3"><Textarea rows={10} placeholder="Paste the job description here…" {...form.register("jobText")} /></FormField>
                <div className="sm:col-span-3 flex justify-end"><Button type="submit" loading={isSubmitting}><Target /> {isSubmitting ? "Matching job…" : "Match my profile"}</Button></div>
              </form>
            </CardContent>
          </Card>
          {result && <MatchResult r={result} />}
        </div>
        <aside>
          <Card>
            <CardHeader><CardTitle>Recent matches</CardTitle></CardHeader>
            <CardContent>
              {history.length === 0 ? <p className="text-sm text-muted-foreground">No matches yet.</p> : (
                <ul className="divide-y">
                  {history.map((h) => (
                    <li key={h.id} className="flex items-center gap-2 py-2 text-sm">
                      <button type="button" onClick={() => open(h.id)} className="min-w-0 flex-1 text-left hover:underline">
                        <p className="truncate font-medium">{h.jobTitle}{h.company ? ` · ${h.company}` : ""}</p>
                        <p className="text-xs text-muted-foreground">{formatDate(h.createdAt, { day: "numeric", month: "short" })}</p>
                      </button>
                      <Badge variant={h.score >= 80 ? "success" : h.score >= 60 ? "warning" : "destructive"}>{h.score}%</Badge>
                      <Button size="icon" variant="ghost" className="size-8" onClick={() => remove(h.id)} aria-label="Delete match"><Trash2 /></Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </>
  );
}

function MatchResult({ r }: { r: JobMatchView }) {
  const b = r.result.breakdown;
  return (
    <div id="job-result" className="scroll-mt-20 space-y-4" aria-live="polite">
      <Card>
        <CardContent className="grid gap-6 pt-5 sm:grid-cols-[auto_1fr]">
          <div className="text-center sm:border-r sm:pr-6">
            <p className="text-sm text-muted-foreground">Overall match</p>
            <p className={cn("text-5xl font-semibold tabular-nums", r.score >= 80 ? "text-success" : r.score >= 60 ? "text-warning" : "text-destructive")} data-testid="match-score">{r.score}%</p>
            <p className="mt-1 text-xs text-muted-foreground">{r.job.title}{r.job.company ? ` · ${r.job.company}` : ""}</p>
            {r.job.url && <a href={r.job.url} target="_blank" rel="noopener" className="text-xs text-primary underline">View posting</a>}
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {(Object.keys(LABELS) as (keyof typeof LABELS)[]).map((k) => (
              <li key={k} className="text-sm"><div className="flex justify-between"><span>{LABELS[k]}</span><span className="tabular-nums text-muted-foreground">{b[k]}%</span></div><Progress value={b[k]} label={LABELS[k]} className="mt-1" /></li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <Chips title="Strong matches" items={r.result.matched} variant="success" />
        <Chips title="Partial matches" hint="In your profile but not surfaced in a default resume." items={r.result.partial} variant="warning" />
        <Chips title="Missing requirements" hint="Not found in your profile." items={r.result.missing} variant="outline" />
      </div>

      {r.resumes.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Best resume for this job</CardTitle><CardDescription>Your resumes ranked by ATS score against this posting.</CardDescription></CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {r.resumes.map((x, i) => (
                <li key={x.id} className="flex items-center justify-between gap-2 rounded-md border p-3 text-sm">
                  <span>{i === 0 && <Badge variant="success" className="mr-2">Best</Badge>}{x.title}</span>
                  <span className="flex items-center gap-3"><span className="tabular-nums text-muted-foreground">{x.score}</span><Button asChild size="sm" variant="outline"><Link href={`/resumes/${x.id}`}>Tailor</Link></Button></span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <ListCard title="Resume changes" items={r.resumeChanges} />
        <ListCard title="Profile improvements" items={r.profileChanges} />
        <ListCard title="LinkedIn changes" items={r.linkedinChanges} />
        <Card>
          <CardHeader><CardTitle>Skills to learn</CardTitle><CardDescription>Required ones first. Only add a skill to your profile once you&apos;ve actually used it.</CardDescription></CardHeader>
          <CardContent>
            {r.skillsToLearn.length === 0 ? <p className="text-sm text-muted-foreground">Nothing missing — you cover every skill mentioned.</p> : (
              <ul className="flex flex-wrap gap-1.5">{r.skillsToLearn.map((s) => <li key={s.name}><Badge variant={s.required ? "destructive" : "secondary"}>{s.name}{s.required ? " · required" : ""}</Badge></li>)}</ul>
            )}
          </CardContent>
        </Card>
      </div>
      <p className="text-xs text-muted-foreground">Whether to apply is your call. A lower score usually means the posting lists more tools than any one person has — focus on the required ones.</p>
    </div>
  );
}

function Chips({ title, hint, items, variant }: { title: string; hint?: string; items: string[]; variant: "success" | "warning" | "outline" }) {
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm">{title} <span className="text-muted-foreground">({items.length})</span></CardTitle>{hint && <CardDescription>{hint}</CardDescription>}</CardHeader>
      <CardContent>{items.length === 0 ? <p className="text-xs text-muted-foreground">None</p> : <div className="flex flex-wrap gap-1.5">{items.map((s) => <Badge key={s} variant={variant}>{s}</Badge>)}</div>}</CardContent>
    </Card>
  );
}

function ListCard({ title, items }: { title: string; items: string[] }) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent>{items.length === 0 ? <p className="text-sm text-muted-foreground">No changes suggested.</p> : <ul className="list-disc space-y-1.5 pl-5 text-sm">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>}</CardContent>
    </Card>
  );
}
