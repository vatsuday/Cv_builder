import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, UserCircle } from "lucide-react";
import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PageHeader, Progress } from "@/components/ui/primitives";
import { NAV } from "@/components/nav";
import { computeReadiness, getFullProfile } from "@/features/profile/service";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const session = await auth();
  const profile = await getFullProfile(session!.user.id);
  const readiness = computeReadiness(profile);
  const { firstName } = profile.basics;
  const empty = readiness.score === 0;

  // Module scores: profile-derived until each module's own analyzer lands.
  const done = (k: string) => readiness.checks.find((c) => c.key === k)?.done ?? false;
  const pct = (keys: string[]) => Math.round((keys.filter(done).length / keys.length) * 100);
  const modules = [
    { label: "Profile", value: readiness.score, href: "/profile" },
    { label: "Skills", value: pct(["skills"]), href: "/profile#skills" },
    { label: "Projects", value: pct(["projects"]), href: "/profile#projects" },
    { label: "Experience", value: pct(["experience", "measurable"]), href: "/profile#experiences" },
    { label: "Links", value: pct(["links"]), href: "/profile#socialLinks" },
  ];

  return (
    <>
      <PageHeader title={`Welcome${firstName ? `, ${firstName}` : ""}`} description="Your professional readiness at a glance." />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Professional Readiness</CardTitle>
            <CardDescription>How complete and resume-ready your master profile is.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-4xl font-semibold tabular-nums">{readiness.score}<span className="text-lg text-muted-foreground"> / 100</span></p>
            <Progress value={readiness.score} label="Readiness score" className="mt-3" />
            <ul className="mt-4 space-y-2">
              {modules.map((m) => (
                <li key={m.label} className="text-sm">
                  <Link href={m.href} className="flex items-center justify-between hover:underline"><span>{m.label}</span><span className="tabular-nums text-muted-foreground">{m.value}%</span></Link>
                  <Progress value={m.value} label={`${m.label} score`} className="mt-1 h-1.5" />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recommended actions</CardTitle>
            <CardDescription>The most impactful things to do next.</CardDescription>
          </CardHeader>
          <CardContent>
            {readiness.next.length === 0 ? (
              <p className="text-sm text-muted-foreground">Your profile is complete. Next: build a resume tailored to a target role.</p>
            ) : (
              <ul className="space-y-2">
                {readiness.next.map((c) => (
                  <li key={c.key} className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm">
                    <span>{c.action}</span>
                    <Button asChild size="sm" variant="ghost"><Link href={c.href}>Go <ArrowRight /></Link></Button>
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

      {empty && (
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
