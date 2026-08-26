"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, ScanSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Alert, Badge, Progress } from "@/components/ui/primitives";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { AREA_LABELS, type Area } from "./analyze-content";
import type { AnalysisView, ScorePoint } from "./content-service";

export function scoreTone(s: number) { return s >= 80 ? "text-success" : s >= 60 ? "text-warning" : "text-destructive"; }

/** Tiny single-series score-over-time line under the ATS score. Identity comes from
    the caption, values from native tooltips — text stays in text tokens. */
function ScoreSparkline({ points }: { points: ScorePoint[] }) {
  if (points.length < 2) return null;
  const w = 104, h = 28, pad = 4;
  const scores = points.map((p) => p.score);
  const min = Math.min(...scores), max = Math.max(...scores);
  const y = (s: number) => (max === min ? h / 2 : pad + (h - 2 * pad) * (1 - (s - min) / (max - min)));
  const x = (i: number) => pad + ((w - 2 * pad) * i) / (points.length - 1);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.score).toFixed(1)}`).join(" ");
  return (
    <div className="mt-2 flex flex-col items-center gap-0.5">
      <svg width={w} height={h} role="img" aria-label={`ATS score history: ${scores.join(", ")}`}>
        <path d={d} fill="none" className="stroke-primary" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((p, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={y(p.score)} r={i === points.length - 1 ? 3 : 2} className="fill-primary" />
            <circle cx={x(i)} cy={y(p.score)} r={6} fill="transparent">
              <title>{`${p.score} / 100${p.jobTitle ? ` · vs ${p.jobTitle}` : ""} · ${new Date(p.createdAt).toLocaleDateString()}`}</title>
            </circle>
          </g>
        ))}
      </svg>
      <span className="text-[11px] tabular-nums text-muted-foreground">{scores[0]} → {scores[scores.length - 1]} · {points.length} analyses</span>
    </div>
  );
}

export function AnalysisPanel({ resumeId, initial, history, onAnalysis, onAddSkill }: {
  resumeId: string; initial: AnalysisView | null; history?: ScorePoint[]; onAnalysis?: (a: AnalysisView) => void;
  /** When provided, missing job-match skills get a one-click "add to Skills" action (confirmed by the user). */
  onAddSkill?: (skill: string) => Promise<void>;
}) {
  const [view, setView] = useState(initial);
  const [hist, setHist] = useState<ScorePoint[]>(history ?? []);
  const [loading, setLoading] = useState<"plain" | "job" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showJd, setShowJd] = useState(false);
  const [jd, setJd] = useState({ jobTitle: "", company: "", jobText: "" });
  const [pendingSkill, setPendingSkill] = useState<string | null>(null);
  const [addingSkill, setAddingSkill] = useState(false);
  const [addedSkills, setAddedSkills] = useState<string[]>([]);

  async function run(withJob: boolean) {
    setLoading(withJob ? "job" : "plain"); setError(null);
    try {
      const a = await apiJson.post<AnalysisView>(`/api/resumes/${resumeId}/analyze`, withJob ? jd : {});
      setView(a); onAnalysis?.(a);
      setHist((h) => [...h, { score: a.analysis.score, createdAt: a.createdAt, jobTitle: a.job?.title ?? null }].slice(-12));
    } catch (e) {
      const msg = e instanceof ApiClientError ? (e.code === "VALIDATION_ERROR" ? "Paste the full job description (at least 80 characters)." : e.message) : "Analysis couldn't be completed. Please try again.";
      setError(msg);
    } finally { setLoading(null); }
  }

  if (!view) {
    return (
      <Card><CardContent className="flex flex-col items-center gap-3 py-10 text-center">
        <ScanSearch className="size-8 text-primary" />
        <p className="font-medium">Not analyzed yet</p>
        <Button onClick={() => run(false)} loading={loading === "plain"}>{loading ? "Analyzing resume…" : "Analyze ATS compatibility"}</Button>
        {error && <Alert variant="destructive">{error}</Alert>}
      </CardContent></Card>
    );
  }

  const a = view.analysis;
  return (
    <div className="space-y-4" aria-live="polite">
      <Card>
        <CardContent className="grid gap-6 pt-5 sm:grid-cols-[auto_1fr]">
          <div className="text-center sm:border-r sm:pr-6">
            <p className="text-sm text-muted-foreground">ATS Compatibility</p>
            <p className={cn("text-5xl font-semibold tabular-nums", scoreTone(a.score))} data-testid="ats-score">{a.score}</p>
            <p className="text-xs text-muted-foreground">out of 100</p>
            {view.job && <Badge variant="secondary" className="mt-2">vs {view.job.title}</Badge>}
            <ScoreSparkline points={hist} />
            <div className="mt-3 flex flex-col gap-1">
              <Button size="sm" variant="outline" onClick={() => run(false)} loading={loading === "plain"}>Re-analyze</Button>
              <Button size="sm" variant="ghost" onClick={() => setShowJd((s) => !s)}>{showJd ? "Hide job description" : "Analyze against a job"}</Button>
            </div>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {(Object.keys(AREA_LABELS) as Area[]).map((k) => (
              <li key={k} className="text-sm"><div className="flex justify-between"><span>{AREA_LABELS[k]}</span><span className="tabular-nums text-muted-foreground">{a.breakdown[k]}%</span></div><Progress value={a.breakdown[k]} label={AREA_LABELS[k]} className="mt-1" /></li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {showJd && (
        <Card>
          <CardHeader><CardTitle>Analyze against a job description</CardTitle><CardDescription>Optional. Paste the posting to see how well this resume matches it.</CardDescription></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <FormField label="Job title" htmlFor="jd-title"><Input value={jd.jobTitle} onChange={(e) => setJd({ ...jd, jobTitle: e.target.value })} /></FormField>
            <FormField label="Company" htmlFor="jd-company"><Input value={jd.company} onChange={(e) => setJd({ ...jd, company: e.target.value })} /></FormField>
            <FormField label="Job description" htmlFor="jd-text" className="sm:col-span-2"><Textarea rows={8} value={jd.jobText} onChange={(e) => setJd({ ...jd, jobText: e.target.value })} placeholder="Paste the job description here…" /></FormField>
            {error && <Alert variant="destructive" className="sm:col-span-2">{error}</Alert>}
            <div className="sm:col-span-2 flex justify-end"><Button onClick={() => run(true)} loading={loading === "job"} disabled={jd.jobText.trim().length < 80}>{loading === "job" ? "Matching…" : "Analyze match"}</Button></div>
          </CardContent>
        </Card>
      )}
      {error && !showJd && <Alert variant="destructive">{error}</Alert>}

      {a.jobMatch && (
        <Card>
          <CardHeader><CardTitle>Job match</CardTitle><CardDescription>{view.job?.title}{view.job?.company ? ` · ${view.job.company}` : ""}</CardDescription></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-[auto_1fr]">
            <p className={cn("text-4xl font-semibold tabular-nums", scoreTone(a.jobMatch.score))} data-testid="job-match">{a.jobMatch.score}%</p>
            <ul className="grid gap-2 sm:grid-cols-2 text-sm">
              {([["Keyword Match", a.jobMatch.keywordMatch], ["Skills Match", a.jobMatch.skillsMatch], ["Experience Match", a.jobMatch.experienceMatch], ["Responsibilities Match", a.jobMatch.responsibilitiesMatch], ["Project Match", a.jobMatch.projectMatch]] as [string, number][]).map(([l, v]) => (
                <li key={l}><div className="flex justify-between"><span>{l}</span><span className="tabular-nums text-muted-foreground">{v}%</span></div><Progress value={v} label={l} className="mt-1 h-1.5" /></li>
              ))}
            </ul>
            <div className="sm:col-span-2 flex flex-wrap gap-1.5 text-xs">
              {a.jobMatch.matched.map((s) => <Badge key={s} variant="success">{s}</Badge>)}
              {a.jobMatch.missing.map((s) => addedSkills.includes(s)
                ? <Badge key={s} variant="success">{s} · added ✓</Badge>
                : onAddSkill
                  ? <button key={s} type="button" onClick={() => setPendingSkill(s)} title={`Add "${s}" to your Skills section`} className="inline-flex items-center rounded-full border px-2 py-0.5 font-medium transition-colors hover:border-primary hover:text-primary">{s} · missing <span className="ml-1 font-semibold">+ add</span></button>
                  : <Badge key={s} variant="outline">{s} · missing</Badge>)}
            </div>
            {onAddSkill && a.jobMatch.missing.length > 0 && <p className="sm:col-span-2 text-xs text-muted-foreground">Only add skills you genuinely have — keyword stuffing gets resumes rejected by recruiters.</p>}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-success">What&apos;s good</CardTitle></CardHeader>
          <CardContent>{a.good.length === 0 ? <p className="text-sm text-muted-foreground">Nothing stands out yet — follow the recommendations below.</p> : <ul className="space-y-1.5 text-sm">{a.good.map((g) => <li key={g} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />{g}</li>)}</ul>}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-warning">Needs improvement</CardTitle></CardHeader>
          <CardContent>{a.improve.length === 0 ? <p className="text-sm text-muted-foreground">No issues found.</p> : <ul className="space-y-1.5 text-sm">{a.improve.map((g) => <li key={g} className="flex gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />{g}</li>)}</ul>}</CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={pendingSkill !== null}
        onOpenChange={(o) => !o && setPendingSkill(null)}
        title={`Add "${pendingSkill}" to Skills?`}
        description="Only add this if you genuinely have the skill. It goes into your Skills section and you can edit or remove it any time in the Edit tab."
        confirmLabel="Add skill"
        variant="default"
        loading={addingSkill}
        onConfirm={async () => {
          if (!pendingSkill || !onAddSkill) return;
          setAddingSkill(true);
          try { await onAddSkill(pendingSkill); setAddedSkills((xs) => [...xs, pendingSkill]); setPendingSkill(null); }
          finally { setAddingSkill(false); }
        }}
      />

      <Card>
        <CardHeader><CardTitle>Recommendations</CardTitle><CardDescription>In priority order. The Enhancer can apply many of these with your approval.</CardDescription></CardHeader>
        <CardContent>
          {a.recommendations.length === 0 ? <p className="text-sm text-muted-foreground">This resume is in good shape.</p> : <ol className="list-decimal space-y-1 pl-5 text-sm">{a.recommendations.map((r) => <li key={r}>{r}</li>)}</ol>}
          <p className="mt-3 text-xs text-muted-foreground">{a.stats.words} words · {a.stats.bullets} bullets ({a.stats.measurable} with numbers, {a.stats.actionVerbs} with action verbs) · {a.stats.sections} sections</p>
        </CardContent>
      </Card>
    </div>
  );
}
