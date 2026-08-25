import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, UserCircle } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PageHeader, Progress } from "@/components/ui/primitives";
import { NAV } from "@/components/nav";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const session = await auth();
  const userId = session!.user.id;
  const profile = await db.profile.findUnique({
    where: { userId },
    select: {
      firstName: true, headline: true, summary: true,
      _count: { select: { educations: true, experiences: true, projects: true, skills: true } },
    },
  });

  // Phase-2 readiness: simple completeness until the real scoring engine (Phase 3+) lands.
  const c = profile?._count ?? { educations: 0, experiences: 0, projects: 0, skills: 0 };
  const checks = [
    { label: "Basic info", done: Boolean(profile?.firstName && profile.headline) },
    { label: "Summary", done: Boolean(profile?.summary) },
    { label: "Education", done: c.educations > 0 },
    { label: "Experience", done: c.experiences > 0 },
    { label: "Projects", done: c.projects > 0 },
    { label: "Skills", done: c.skills >= 3 },
  ];
  const score = Math.round((checks.filter((x) => x.done).length / checks.length) * 100);
  const todo = checks.filter((x) => !x.done);

  return (
    <>
      <PageHeader title={`Welcome${profile?.firstName ? `, ${profile.firstName}` : ""}`} description="Your professional readiness at a glance." />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Professional Readiness</CardTitle>
            <CardDescription>Based on how complete your master profile is.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-semibold tabular-nums">{score}<span className="text-lg text-muted-foreground"> / 100</span></p>
            <Progress value={score} label="Readiness score" className="mt-3" />
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recommended actions</CardTitle>
            <CardDescription>The most impactful things to do next.</CardDescription>
          </CardHeader>
          <CardContent>
            {todo.length === 0 ? (
              <p className="text-sm text-muted-foreground">Your profile basics are complete. Next: build your first resume.</p>
            ) : (
              <ul className="space-y-2">
                {todo.slice(0, 4).map((t) => (
                  <li key={t.label} className="flex items-center justify-between rounded-md border p-3 text-sm">
                    <span>Add {t.label.toLowerCase()} to your profile</span>
                    <Button asChild size="sm" variant="ghost"><Link href="/profile">Add <ArrowRight /></Link></Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <h2 className="mb-3 mt-8 text-lg font-semibold">Your tools</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {NAV.filter((n) => !["/dashboard", "/settings"].includes(n.href)).map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link href={href} className="flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors hover:bg-muted">
              <Icon className="size-5 text-primary" aria-hidden />
              <span className="text-sm font-medium">{label}</span>
            </Link>
          </li>
        ))}
      </ul>

      {!profile?.firstName && (
        <div className="mt-8 flex flex-col items-center rounded-xl border border-dashed p-8 text-center">
          <UserCircle className="mb-2 size-8 text-muted-foreground" />
          <p className="font-medium">Start with your master profile</p>
          <p className="mt-1 text-sm text-muted-foreground">Everything else is built from it.</p>
          <Button asChild className="mt-4"><Link href="/profile">Set up profile</Link></Button>
        </div>
      )}
    </>
  );
}
