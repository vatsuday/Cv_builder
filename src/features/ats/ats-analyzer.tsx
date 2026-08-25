"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { ScanSearch, FileText, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Alert, Badge, EmptyState, PageHeader, Progress } from "@/components/ui/primitives";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { cn, formatDate } from "@/lib/utils";
import { analyzeSchema, type AnalyzeInput, type AtsAnalysisView } from "./schemas";

interface ResumeOpt { id: string; title: string; targetRole: string }
interface HistoryRow { id: string; score: number; createdAt: string; resumeTitle: string; jobTitle: string; company: string }

const AREA_LABEL: Record<keyof AtsAnalysisView["result"]["breakdown"], string> = {
  keywordMatch: "Keyword match", skillsMatch: "Skills match", experienceMatch: "Experience match", educationMatch: "Education match", formatting: "Formatting & structure", projectRelevance: "Project relevance",
};

export function AtsAnalyzer({ resumes, history: initialHistory }: { resumes: ResumeOpt[]; history: HistoryRow[] }) {
  const [result, setResult] = useState<AtsAnalysisView | null>(null);
  const [history, setHistory] = useState(initialHistory);
  const [error, setError] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const form = useForm<z.input<typeof analyzeSchema>, unknown, AnalyzeInput>({ resolver: zodResolver(analyzeSchema), defaultValues: { resumeId: resumes[0]?.id ?? "", jobTitle: "", company: "", jobText: "" } });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: AnalyzeInput) {
    setError(null);
    try {
      const r = await apiJson.post<AtsAnalysisView>("/api/ats", values);
      setResult(r);
      setHistory((h) => [{ id: r.id, score: r.score, createdAt: String(r.createdAt), resumeTitle: r.resume?.title ?? "", jobTitle: r.job?.title ?? "", company: r.job?.company ?? "" }, ...h]);
      document.getElementById("ats-result")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "The analysis couldn't be completed. Please try again.");
    }
  }
  async function open(id: string) {
    setLoadingId(id);
    try { setResult(await apiJson.get<AtsAnalysisView>(`/api/ats/${id}`)); document.getElementById("ats-result")?.scrollIntoView({ behavior: "smooth" }); }
    catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't load this analysis."); }
    finally { setLoadingId(null); }
  }
  async function remove(id: string) {
    try { await apiJson.del(`/api/ats/${id}`); setHistory((h) => h.filter((x) => x.id !== id)); if (result?.id === id) setResult(null); }
    catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't delete."); }
  }

  if (resumes.length === 0) {
    return (
      <>
        <PageHeader title="ATS Analyzer" description="Check how well a resume matches a job description." />
        <EmptyState icon={FileText} title="Create a resume first" description="The analyzer compares one of your resumes against a job description." action={<Button asChild><Link href="/resumes">Go to Resume Builder</Link></Button>} />
      </>
    );
  }

  return (
    <>
      <PageHeader title="ATS Analyzer" description="Paste a job description to see how an applicant tracking system would score your resume — and what to fix." />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card>
            <CardContent className="pt-5">
              <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
                {error && <Alert variant="destructive" className="sm:col-span-2">{error} <Button variant="link" size="sm" className="h-auto p-0" onClick={() => form.handleSubmit(onSubmit)()}>Try again</Button></Alert>}
                <FormField label="Resume" htmlFor="resumeId" error={errors.resumeId?.message} required>
                  <select className="flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm" {...form.register("resumeId")}>
                    {resumes.map((r) => <option key={r.id} value={r.id}>{r.title}{r.targetRole ? ` — ${r.targetRole}` : ""}</option>)}
                  </select>
                </FormField>
                <FormField label="Job title" htmlFor="jobTitle" error={errors.jobTitle?.message} hint="Optional, detected from the text if empty"><Input {...form.register("jobTitle")} /></FormField>
                <FormField label="Company" htmlFor="company" error={errors.company?.message}><Input {...form.register("company")} /></FormField>
                <FormField label="Job description" htmlFor="jobText" error={errors.jobText?.message} required className="sm:col-span-2" hint="Paste the full posting: responsibilities, requirements, nice-to-haves.">
                  <Textarea rows={10} placeholder="Paste the job description here…" {...form.register("jobText")} />
                </FormField>
                <div className="sm:col-span-2 flex justify-end">
                  <Button type="submit" loading={isSubmitting}><ScanSearch /> {isSubmitting ? "Analyzing resume…" : "Analyze"}</Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {result && <ResultView r={result} />}
        </div>

        <aside>
          <Card>
            <CardHeader><CardTitle>Recent analyses</CardTitle><CardDescription>Your last {Math.min(history.length, 30)} runs.</CardDescription></CardHeader>
            <CardContent>
              {history.length === 0 ? <p className="text-sm text-muted-foreground">No analyses yet.</p> : (
                <ul className="divide-y">
                  {history.map((h) => (
                    <li key={h.id} className="flex items-center gap-2 py-2 text-sm">
                      <button type="button" onClick={() => open(h.id)} className="min-w-0 flex-1 text-left hover:underline" disabled={loadingId === h.id}>
                        <p className="truncate font-medium">{h.jobTitle}{h.company ? ` · ${h.company}` : ""}</p>
                        <p className="truncate text-xs text-muted-foreground">{h.resumeTitle} · {formatDate(h.createdAt, { day: "numeric", month: "short" })}</p>
                      </button>
                      <ScoreBadge score={h.score} />
                      <Button size="icon" variant="ghost" className="size-8" onClick={() => remove(h.id)} aria-label="Delete analysis"><Trash2 /></Button>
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

function ScoreBadge({ score }: { score: number }) {
  return <Badge variant={score >= 80 ? "success" : score >= 60 ? "warning" : "destructive"}>{score}</Badge>;
}

function ResultView({ r }: { r: AtsAnalysisView }) {
  const sev = { high: "destructive", medium: "warning", low: "secondary" } as const;
  return (
    <div id="ats-result" className="scroll-mt-20 space-y-4" aria-live="polite">
      <Card>
        <CardContent className="grid gap-6 pt-5 sm:grid-cols-[auto_1fr]">
          <div className="text-center sm:pr-6 sm:border-r">
            <p className="text-sm text-muted-foreground">ATS Score</p>
            <p className={cn("text-5xl font-semibold tabular-nums", r.score >= 80 ? "text-success" : r.score >= 60 ? "text-warning" : "text-destructive")} data-testid="ats-score">{r.score}</p>
            <p className="text-xs text-muted-foreground">out of 100</p>
            <p className="mt-2 text-xs text-muted-foreground">{r.resume?.title} vs {r.job?.title}</p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {(Object.keys(r.result.breakdown) as (keyof typeof r.result.breakdown)[]).map((k) => (
              <li key={k} className="text-sm">
                <div className="flex justify-between"><span>{AREA_LABEL[k]}</span><span className="tabular-nums text-muted-foreground">{r.result.breakdown[k]}%</span></div>
                <Progress value={r.result.breakdown[k]} label={AREA_LABEL[k]} className="mt-1" />
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <SkillList title="Strong matches" hint="On this resume and in the job." items={r.result.matched} variant="success" />
        <SkillList title="In your profile, not on this resume" hint="Add these to this resume — you already have them." items={r.result.partial} variant="warning" />
        <SkillList title="Not in your profile" hint="Only add if you genuinely have experience." items={r.result.missing} variant="outline" />
      </div>

      <Card>
        <CardHeader><CardTitle>Recommendations</CardTitle><CardDescription>Most important first. We never suggest adding skills you don&apos;t have.</CardDescription></CardHeader>
        <CardContent>
          {r.result.recommendations.length === 0 ? <p className="text-sm text-muted-foreground">Nothing to fix — this resume is well aligned.</p> : (
            <ul className="space-y-2">
              {r.result.recommendations.map((x, i) => (
                <li key={i} className="flex items-start gap-2 rounded-md border p-3 text-sm">
                  <Badge variant={sev[x.severity]} className="mt-0.5 shrink-0 capitalize">{x.severity}</Badge>
                  <span>{x.message}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-xs text-muted-foreground">Job requirements detected: {r.parsedJob.yearsRequired !== null ? `${r.parsedJob.yearsRequired}+ years · ` : ""}{r.parsedJob.degrees.length ? `${r.parsedJob.degrees.join("/")} · ` : ""}{r.parsedJob.skills.length} skills · {r.result.stats.wordCount} words on resume · {r.result.stats.bulletCount} bullets ({r.result.stats.measurableBullets} with numbers)</p>
          {r.resume && <Button asChild variant="outline" size="sm" className="mt-3"><Link href={`/resumes/${r.resume.id}`}>Edit this resume</Link></Button>}
        </CardContent>
      </Card>
    </div>
  );
}

function SkillList({ title, hint, items, variant }: { title: string; hint: string; items: string[]; variant: "success" | "warning" | "outline" }) {
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm">{title} <span className="text-muted-foreground">({items.length})</span></CardTitle><CardDescription>{hint}</CardDescription></CardHeader>
      <CardContent>
        {items.length === 0 ? <p className="text-xs text-muted-foreground">None</p> : <div className="flex flex-wrap gap-1.5">{items.map((s) => <Badge key={s} variant={variant}>{s}</Badge>)}</div>}
      </CardContent>
    </Card>
  );
}
