"use client";

import { useState } from "react";
import Link from "next/link";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/primitives";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { toast } from "sonner";
import { AnalysisPanel } from "./analysis-view";
import type { AnalysisView } from "./content-service";

interface Opt { id: string; title: string }

export function AtsPage({ resumes, initial }: { resumes: Opt[]; initial: Record<string, AnalysisView | null> }) {
  const [resumeId, setResumeId] = useState(resumes[0]?.id ?? "");
  const [cache, setCache] = useState(initial);
  const [loading, setLoading] = useState(false);

  async function select(id: string) {
    setResumeId(id);
    if (id in cache) return;
    setLoading(true);
    try { setCache((c) => ({ ...c, [id]: null })); const a = await apiJson.get<AnalysisView | null>(`/api/resumes/${id}/analyze`); setCache((c) => ({ ...c, [id]: a })); }
    catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't load analysis."); }
    finally { setLoading(false); }
  }

  if (resumes.length === 0) {
    return (<><PageHeader title="ATS Analyzer" description="Check how applicant tracking systems read your resume." /><EmptyState icon={FileText} title="Upload a resume first" description="The analyzer scores one of your resumes and explains exactly what to fix." action={<Button asChild><Link href="/resumes">Upload CV</Link></Button>} /></>);
  }
  return (
    <>
      <PageHeader title="ATS Analyzer" description="Score, breakdown and a plain-language explanation — optionally against a job description." />
      <Card className="mb-4"><CardContent className="flex flex-col gap-2 pt-5 sm:flex-row sm:items-center">
        <label className="text-sm font-medium" htmlFor="ats-resume">Resume</label>
        <select id="ats-resume" value={resumeId} onChange={(e) => select(e.target.value)} className="flex h-10 flex-1 rounded-md border border-input bg-card px-3 text-sm">{resumes.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select>
        <Button asChild variant="outline"><Link href={`/resumes/${resumeId}?tab=enhance`}>Enhance this resume</Link></Button>
      </CardContent></Card>
      {loading ? <p className="text-sm text-muted-foreground">Loading…</p> : <AnalysisPanel key={resumeId} resumeId={resumeId} initial={cache[resumeId] ?? null} />}
    </>
  );
}
