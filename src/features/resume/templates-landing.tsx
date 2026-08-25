"use client";

import Link from "next/link";
import { LayoutTemplate } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge, EmptyState, PageHeader } from "@/components/ui/primitives";
import { TEMPLATES } from "./schemas";

/** Template gallery. Selecting one opens the resume workspace's Template tab (content is preserved). */
export function TemplatesLanding({ resumes }: { resumes: { id: string; title: string }[] }) {
  return (
    <>
      <PageHeader title="Templates" description="Every template keeps your content identical — only the presentation changes. ATS templates are safest for automated screening." />
      <ul className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TEMPLATES.map((t) => (
          <li key={t.id}>
            <Card className="flex h-full flex-col">
              <CardHeader>
                <div className="flex items-center justify-between gap-2"><CardTitle className="text-base">{t.name}</CardTitle>{t.ats ? <Badge variant="success">ATS friendly ✓</Badge> : <Badge variant="warning">Human-first</Badge>}</div>
                <CardDescription>{t.description}</CardDescription>
              </CardHeader>
              <CardContent className="mt-auto text-xs text-muted-foreground"><Badge variant="secondary" className="mr-2">{t.category}</Badge>{t.recommended}</CardContent>
            </Card>
          </li>
        ))}
      </ul>
      {resumes.length === 0 ? (
        <EmptyState icon={LayoutTemplate} title="Upload a resume to apply a template" description="Templates apply to one of your resumes." action={<Button asChild><Link href="/resumes">Upload CV</Link></Button>} />
      ) : (
        <Card><CardContent className="flex flex-wrap items-center gap-2 pt-5"><span className="text-sm font-medium">Apply a template to:</span>{resumes.map((r) => <Button key={r.id} asChild size="sm" variant="outline"><Link href={`/resumes/${r.id}?tab=template`}>{r.title}</Link></Button>)}</CardContent></Card>
      )}
    </>
  );
}
