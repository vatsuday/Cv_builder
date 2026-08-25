"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/primitives";
import { BasicsForm } from "./basics-form";
import { SectionList } from "./section-list";
import { SECTIONS, SECTION_KEYS, type BasicsInput, type SectionKey } from "./sections";

type Item = Record<string, unknown> & { id: string };

// Readiness is computed client-side from the same pure function for instant feedback.
import { computeReadiness, type FullProfile, type Readiness } from "./readiness";

export function ProfileEditor({ initial }: { initial: FullProfile & { readiness: Readiness } }) {
  const [basics, setBasics] = useState<BasicsInput>(initial.basics);
  const [sections, setSections] = useState(initial.sections as Record<SectionKey, Item[]>);
  const readiness = computeReadiness({ basics: { ...basics, id: initial.basics.id, updatedAt: initial.basics.updatedAt }, sections });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <div className="space-y-6">
        <BasicsForm initial={initial.basics} onSaved={setBasics} />
        {SECTION_KEYS.map((k) => (
          <SectionList key={k} def={SECTIONS[k]} items={sections[k]} onChange={(items) => setSections((s) => ({ ...s, [k]: items }))} />
        ))}
      </div>

      <aside className="order-first lg:order-none">
        <div className="lg:sticky lg:top-20 space-y-4">
          <Card>
            <CardHeader><CardTitle>Profile strength</CardTitle></CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold tabular-nums" data-testid="profile-score">{readiness.score}<span className="text-base text-muted-foreground"> / 100</span></p>
              <Progress value={readiness.score} label="Profile strength" className="mt-2" />
              {readiness.next.length > 0 && (
                <ul className="mt-4 space-y-2 text-sm">
                  {readiness.next.map((c) => (
                    <li key={c.key}>
                      <a href={c.href} className="flex items-start gap-1.5 text-muted-foreground hover:text-foreground">
                        <ArrowRight className="mt-0.5 size-3.5 shrink-0" />{c.action}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              {readiness.score >= 80 && (
                <Link href="/resumes" className="mt-4 inline-flex text-sm text-primary hover:underline">Build a resume from this profile →</Link>
              )}
            </CardContent>
          </Card>
          <nav aria-label="Profile sections" className="hidden lg:block rounded-xl border bg-card p-3 text-sm">
            <a href="#basics" className="block rounded px-2 py-1 text-muted-foreground hover:bg-muted hover:text-foreground">Basics</a>
            {SECTION_KEYS.map((k) => (
              <a key={k} href={`#${k}`} className="flex items-center justify-between rounded px-2 py-1 text-muted-foreground hover:bg-muted hover:text-foreground">
                {SECTIONS[k].label}<span className="text-xs tabular-nums">{sections[k].length}</span>
              </a>
            ))}
          </nav>
        </div>
      </aside>
    </div>
  );
}
