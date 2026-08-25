"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/primitives";

/** Entry point: pick a resume to enhance. The enhancer itself lives in the resume workspace. */
export function EnhanceLanding({ resumes }: { resumes: { id: string; title: string }[] }) {
  if (resumes.length === 0) {
    return (<><PageHeader title="CV Enhancer" description="Improve your CV's wording and ATS compatibility — without inventing anything." /><EmptyState icon={Sparkles} title="Upload a resume first" description="The enhancer works on one of your resumes." action={<Button asChild><Link href="/resumes">Upload CV</Link></Button>} /></>);
  }
  return (
    <>
      <PageHeader title="CV Enhancer" description="Pick a resume to enhance. You'll review every change before it's applied — the enhancer never invents facts." />
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {resumes.map((r) => (
          <li key={r.id}><Card><CardContent className="flex items-center justify-between gap-2 pt-5"><span className="min-w-0 truncate font-medium">{r.title}</span><Button asChild size="sm"><Link href={`/resumes/${r.id}?tab=enhance`}><Sparkles /> Enhance</Link></Button></CardContent></Card></li>
        ))}
      </ul>
    </>
  );
}
