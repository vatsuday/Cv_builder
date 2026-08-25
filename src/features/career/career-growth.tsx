"use client";

import { useState } from "react";
import Link from "next/link";
import { GraduationCap, Lightbulb, MessageSquareText, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { Alert, Badge, PageHeader, Progress } from "@/components/ui/primitives";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { GapAnalysis } from "./analyze";
import type { Evaluation, Question } from "./interview";

interface Props { roles: { id: string; title: string; family: string }[]; jobs: { id: string; title: string; company: string }[]; defaultRoleId: string }

export function CareerGrowth({ roles, jobs, defaultRoleId }: Props) {
  const [target, setTarget] = useState(`role:${defaultRoleId}`);
  const [tab, setTab] = useState<"gaps" | "interview">("gaps");
  const [gap, setGap] = useState<GapAnalysis | null>(null);
  const [questions, setQuestions] = useState<{ role: string; questions: Question[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const body = () => (target.startsWith("job:") ? { jobId: target.slice(4) } : { roleId: target.slice(5) });

  async function analyze() {
    setLoading(true); setError(null);
    try {
      if (tab === "gaps") setGap(await apiJson.post<GapAnalysis>("/api/career/gap", body()));
      else setQuestions(await apiJson.post<{ role: string; questions: Question[] }>("/api/career/interview/questions", body()));
    } catch (e) { setError(e instanceof ApiClientError ? e.message : "Couldn't run the analysis. Please try again."); }
    finally { setLoading(false); }
  }

  return (
    <>
      <PageHeader title="Career Growth" description="See what stands between you and your target role, then practise for the interview." />
      <Card className="mb-6">
        <CardContent className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-end">
          <label className="flex-1 text-sm">
            <span className="mb-1.5 block font-medium">Target</span>
            <select value={target} onChange={(e) => { setTarget(e.target.value); setGap(null); setQuestions(null); }} className="flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm" aria-label="Target role or job">
              <optgroup label="Roles">{roles.map((r) => <option key={r.id} value={`role:${r.id}`}>{r.title}</option>)}</optgroup>
              {jobs.length > 0 && <optgroup label="Saved job descriptions">{jobs.map((j) => <option key={j.id} value={`job:${j.id}`}>{j.title}{j.company ? ` · ${j.company}` : ""}</option>)}</optgroup>}
            </select>
          </label>
          <div className="flex rounded-md border p-0.5" role="tablist" aria-label="Mode">
            <button role="tab" aria-selected={tab === "gaps"} onClick={() => setTab("gaps")} className={cn("rounded px-3 py-1.5 text-sm", tab === "gaps" && "bg-accent text-accent-foreground")}><TrendingUp className="mr-1 inline size-4" />Skill gaps</button>
            <button role="tab" aria-selected={tab === "interview"} onClick={() => setTab("interview")} className={cn("rounded px-3 py-1.5 text-sm", tab === "interview" && "bg-accent text-accent-foreground")}><MessageSquareText className="mr-1 inline size-4" />Interview prep</button>
          </div>
          <Button onClick={analyze} loading={loading}>{loading ? "Analyzing…" : tab === "gaps" ? "Analyze gaps" : "Generate questions"}</Button>
        </CardContent>
        {error && <CardContent><Alert variant="destructive">{error}</Alert></CardContent>}
      </Card>

      {tab === "gaps" && gap && <GapView g={gap} />}
      {tab === "interview" && questions && <InterviewView q={questions} />}
      {!gap && !questions && <p className="text-sm text-muted-foreground">Pick a target and run the analysis. Results only use skills that are on your profile — <Link href="/profile#skills" className="underline">add missing ones</Link> if you genuinely have them.</p>}
    </>
  );
}

function GapView({ g }: { g: GapAnalysis }) {
  const pri = { high: "destructive", medium: "warning", low: "secondary" } as const;
  return (
    <div className="grid gap-4 lg:grid-cols-2" aria-live="polite">
      <Card className="lg:col-span-2">
        <CardContent className="flex flex-wrap items-center gap-6 pt-5">
          <div><p className="text-sm text-muted-foreground">Required-skill coverage for {g.role}</p><p className="text-4xl font-semibold tabular-nums" data-testid="gap-coverage">{g.coverage}%</p></div>
          <div className="min-w-[200px] flex-1"><Progress value={g.coverage} label="Coverage" /><p className="mt-2 text-xs text-muted-foreground">{g.have.length} matching skills · {g.gaps.length} gaps</p></div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>You already have</CardTitle></CardHeader>
        <CardContent>{g.have.length === 0 ? <p className="text-sm text-muted-foreground">No matching skills found on your profile yet.</p> : <div className="flex flex-wrap gap-1.5">{g.have.map((s) => <Badge key={s} variant="success">{s}</Badge>)}</div>}</CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Gaps</CardTitle><CardDescription>Only marked as gaps when the role or job actually asks for them.</CardDescription></CardHeader>
        <CardContent>{g.gaps.length === 0 ? <p className="text-sm text-muted-foreground">No gaps — you cover every listed skill.</p> : <ul className="space-y-1.5">{g.gaps.map((x) => <li key={x.name} className="flex items-center gap-2 text-sm"><Badge variant={pri[x.priority]} className="w-16 justify-center capitalize">{x.priority}</Badge>{x.name}<span className="text-xs text-muted-foreground">— {x.reason}</span></li>)}</ul>}</CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle><GraduationCap className="mr-1 inline size-4" />Learning roadmap</CardTitle><CardDescription>One skill at a time, each proven by something you built.</CardDescription></CardHeader>
        <CardContent>{g.roadmap.length === 0 ? <p className="text-sm text-muted-foreground">Nothing to learn for this target — go deeper instead.</p> : <ol className="space-y-3">{g.roadmap.map((r) => <li key={r.step} className="text-sm"><p className="font-medium">{r.step}. {r.skill}</p><p className="text-muted-foreground">{r.why} {r.proveIt}</p></li>)}</ol>}</CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle><Lightbulb className="mr-1 inline size-4" />Projects to build</CardTitle></CardHeader>
        <CardContent><ul className="list-disc space-y-1.5 pl-5 text-sm">{g.projectIdeas.map((p, i) => <li key={i}>{p}</li>)}</ul></CardContent>
      </Card>
    </div>
  );
}

function InterviewView({ q }: { q: { role: string; questions: Question[] } }) {
  const [active, setActive] = useState<Question | null>(null);
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<Evaluation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cats: { key: Question["category"]; label: string }[] = [{ key: "technical", label: "Technical" }, { key: "project", label: "Your projects & experience" }, { key: "behavioral", label: "Behavioral" }, { key: "hr", label: "HR" }];

  async function evaluate() {
    if (!active) return;
    setLoading(true); setError(null); setResult(null);
    try { setResult(await apiJson.post<Evaluation>("/api/career/interview/evaluate", { question: active.text, answer })); }
    catch (e) { setError(e instanceof ApiClientError ? e.message : "Couldn't evaluate. Please try again."); }
    finally { setLoading(false); }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_420px]" aria-live="polite">
      <div className="space-y-4">
        {cats.map((c) => {
          const qs = q.questions.filter((x) => x.category === c.key);
          if (!qs.length) return null;
          return (
            <Card key={c.key}>
              <CardHeader><CardTitle>{c.label}</CardTitle></CardHeader>
              <CardContent><ul className="space-y-1">{qs.map((x) => <li key={x.id}><button type="button" onClick={() => { setActive(x); setAnswer(""); setResult(null); }} className={cn("w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted", active?.id === x.id && "bg-accent text-accent-foreground")}>{x.text}</button></li>)}</ul></CardContent>
            </Card>
          );
        })}
      </div>
      <aside className="lg:sticky lg:top-20 lg:self-start">
        <Card>
          <CardHeader><CardTitle>Practise</CardTitle><CardDescription>{active ? active.hint : `Pick a question to practise for the ${q.role} interview.`}</CardDescription></CardHeader>
          {active && (
            <CardContent className="space-y-3">
              <p className="text-sm font-medium">{active.text}</p>
              <Textarea rows={7} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Type your answer as you'd say it…" aria-label="Your answer" maxLength={4000} />
              <Button onClick={evaluate} loading={loading} disabled={!answer.trim()}>{loading ? "Evaluating…" : "Evaluate my answer"}</Button>
              {error && <Alert variant="destructive">{error}</Alert>}
              {result && (
                <div className="space-y-2 rounded-md border p-3 text-sm" data-testid="eval-result">
                  <p className="text-2xl font-semibold tabular-nums">{result.score}<span className="text-sm text-muted-foreground"> / 100</span> {result.offline && <Badge variant="warning" className="ml-2 align-middle">Offline mode</Badge>}</p>
                  {result.strengths.length > 0 && <div><p className="font-medium text-success">Strengths</p><ul className="list-disc pl-5">{result.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul></div>}
                  {result.improvements.length > 0 && <div><p className="font-medium text-warning">Improve</p><ul className="list-disc pl-5">{result.improvements.map((s, i) => <li key={i}>{s}</li>)}</ul></div>}
                </div>
              )}
            </CardContent>
          )}
        </Card>
      </aside>
    </div>
  );
}
