"use client";

import { useRef, useState } from "react";
import { Check, Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { TagsInput } from "@/components/ui/tags-input";
import { Badge, PageHeader, Progress } from "@/components/ui/primitives";
import { ImproveButton } from "@/components/improve-dialog";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { LinkedinAnalysis, LinkedinInput } from "./schemas";

const AREA: Record<keyof LinkedinAnalysis["areas"], string> = { headline: "Headline", about: "About", skills: "Skills", experience: "Experience", profile: "Profile setup" };

export function LinkedinOptimizer({ initial, initialAnalysis, profileHeadline, profileSummary, profileSkills }: { initial: LinkedinInput; initialAnalysis: LinkedinAnalysis; profileHeadline: string; profileSummary: string; profileSkills: string[] }) {
  const [data, setData] = useState(initial);
  const [analysis, setAnalysis] = useState(initialAnalysis);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(data);

  function update(patch: Partial<LinkedinInput>) {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    setData(next);
    setStatus("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        const res = await apiJson.put<{ data: LinkedinInput; analysis: LinkedinAnalysis }>("/api/linkedin", latest.current);
        setAnalysis(res.analysis);
        setFieldErrors({});
        setStatus("saved");
      } catch (e) {
        setStatus("error");
        if (e instanceof ApiClientError && e.code === "VALIDATION_ERROR") {
          const fe = (e.details as { fieldErrors?: Record<string, string[]> })?.fieldErrors ?? {};
          setFieldErrors(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, v[0]])));
        } else toast.error(e instanceof ApiClientError ? e.message : "Couldn't save.");
      }
    }, 700);
  }

  function copy(text: string) {
    navigator.clipboard?.writeText(text).then(() => toast.success("Copied")).catch(() => toast.error("Couldn't copy"));
  }

  const failing = analysis.checks.filter((c) => !c.ok).sort((a, b) => b.weight - a.weight);

  return (
    <>
      <PageHeader title="LinkedIn Optimizer" description="Paste what's on your LinkedIn today, get a score, improve it here, then copy it back. We never post to LinkedIn for you."
        actions={<span className="flex items-center gap-1 text-xs text-muted-foreground" role="status">{status === "saving" && <><Loader2 className="size-3 animate-spin" /> Saving…</>}{status === "saved" && <><Check className="size-3 text-success" /> Saved</>}{status === "error" && <span className="text-destructive">Not saved</span>}</span>} />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Headline</CardTitle><CardDescription>Max 220 characters. Name the role you want + 2–3 real skills.{profileHeadline && <> Profile headline: <em>{profileHeadline}</em></>}</CardDescription></CardHeader>
            <CardContent className="space-y-2">
              <FormField label="Headline" htmlFor="headline" error={fieldErrors.headline}><Input value={data.headline} maxLength={220} onChange={(e) => update({ headline: e.target.value })} /></FormField>
              <div className="flex flex-wrap gap-2">
                <ImproveButton text={data.headline} kind="headline" onApply={(v) => update({ headline: v })} />
                {profileHeadline && !data.headline && <Button size="sm" variant="ghost" onClick={() => update({ headline: profileHeadline })}>Use profile headline</Button>}
                <Button size="sm" variant="ghost" onClick={() => copy(data.headline)} disabled={!data.headline}><Copy /> Copy</Button>
                <span className="ml-auto self-center text-xs text-muted-foreground">{data.headline.length}/220</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>About</CardTitle><CardDescription>First person, 300–1,500 characters, key skills, one or two real numbers, and how to reach you.</CardDescription></CardHeader>
            <CardContent className="space-y-2">
              <FormField label="About" htmlFor="about" error={fieldErrors.about}><Textarea rows={8} value={data.about} maxLength={2600} onChange={(e) => update({ about: e.target.value })} /></FormField>
              <div className="flex flex-wrap gap-2">
                <ImproveButton text={data.about} kind="summary" onApply={(v) => update({ about: v })} />
                {profileSummary && !data.about && <Button size="sm" variant="ghost" onClick={() => update({ about: profileSummary })}>Start from profile summary</Button>}
                <Button size="sm" variant="ghost" onClick={() => copy(data.about)} disabled={!data.about}><Copy /> Copy</Button>
                <span className="ml-auto self-center text-xs text-muted-foreground">{data.about.length}/2600</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Skills on LinkedIn</CardTitle><CardDescription>List the skills currently on your LinkedIn profile. We compare them with your master profile.</CardDescription></CardHeader>
            <CardContent className="space-y-3">
              <FormField label="Skills" htmlFor="li-skills" hint="Press Enter to add"><TagsInput id="li-skills" value={data.skills} onChange={(v) => update({ skills: v })} max={100} /></FormField>
              {profileSkills.filter((s) => !data.skills.map((x) => x.toLowerCase()).includes(s.toLowerCase())).length > 0 && (
                <div className="text-sm">
                  <p className="mb-1 text-muted-foreground">From your profile, not yet on LinkedIn:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {profileSkills.filter((s) => !data.skills.map((x) => x.toLowerCase()).includes(s.toLowerCase())).map((s) => (
                      <button key={s} type="button" onClick={() => update({ skills: [...data.skills, s] })} className="rounded-full border px-2.5 py-0.5 text-xs hover:bg-muted">+ {s}</button>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Profile setup</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <FormField label="Custom URL" htmlFor="customUrl" error={fieldErrors.customUrl} hint="https://linkedin.com/in/your-name"><Input value={data.customUrl} onChange={(e) => update({ customUrl: e.target.value })} /></FormField>
              <FormField label="Featured items" htmlFor="featured" hint="Titles of items in your Featured section"><TagsInput id="featured" value={data.featured} onChange={(v) => update({ featured: v })} max={20} /></FormField>
              <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" className="size-4" checked={data.openToWork} onChange={(e) => update({ openToWork: e.target.checked })} /> I have &quot;Open to work&quot; enabled (recruiters only)</label>
            </CardContent>
          </Card>
        </div>

        <aside className="order-first lg:order-none">
          <div className="space-y-4 lg:sticky lg:top-20">
            <Card>
              <CardHeader><CardTitle>LinkedIn score</CardTitle></CardHeader>
              <CardContent>
                <p className={cn("text-4xl font-semibold tabular-nums", analysis.score >= 80 ? "text-success" : analysis.score >= 50 ? "text-warning" : "text-destructive")} data-testid="linkedin-score">{analysis.score}<span className="text-base text-muted-foreground"> / 100</span></p>
                <ul className="mt-3 space-y-2">
                  {(Object.keys(AREA) as (keyof typeof AREA)[]).map((k) => (
                    <li key={k} className="text-sm"><div className="flex justify-between"><span>{AREA[k]}</span><span className="tabular-nums text-muted-foreground">{analysis.areas[k]}%</span></div><Progress value={analysis.areas[k]} label={AREA[k]} className="mt-1 h-1.5" /></li>
                  ))}
                </ul>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Recommendations</CardTitle><CardDescription>{failing.length === 0 ? "Everything checks out." : `${failing.length} to improve, most impactful first.`}</CardDescription></CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {failing.map((c) => (
                    <li key={c.key} className="flex items-start gap-2 text-sm"><Badge variant={c.weight >= 8 ? "destructive" : c.weight >= 5 ? "warning" : "secondary"} className="mt-0.5 shrink-0 capitalize">{c.area}</Badge><span>{c.advice}</span></li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </aside>
      </div>
    </>
  );
}
