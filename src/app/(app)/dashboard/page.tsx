import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, UserCircle } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge, PageHeader, Progress } from "@/components/ui/primitives";
import { NAV } from "@/components/nav";
import { computeReadiness, getFullProfile } from "@/features/profile/service";
import { analyzeForUser } from "@/features/linkedin/service";
import { computeStats } from "@/features/applications/stats";
import type { StatusId } from "@/features/applications/schemas";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const session = await auth();
  const userId = session!.user.id;
  const [profile, linkedin, github, lastAts, resumeCount, apps] = await Promise.all([
    getFullProfile(userId),
    analyzeForUser(userId),
    db.githubProfile.findUnique({ where: { userId }, select: { analysis: true } }),
    db.atsAnalysis.findFirst({ where: { userId }, orderBy: { createdAt: "desc" }, select: { score: true } }),
    db.resume.count({ where: { userId } }),
    db.application.findMany({ where: { userId }, select: { status: true, appliedAt: true, createdAt: true } }),
  ]);
  const readiness = computeReadiness(profile);
  const done = (k: string) => readiness.checks.find((c) => c.key === k)?.done ?? false;
  const pct = (keys: string[]) => Math.round((keys.filter(done).length / keys.length) * 100);
  const ghScore = (() => { try { return (JSON.parse(github?.analysis ?? "{}") as { score?: number }).score ?? null; } catch { return null; } })();
  const appStats = computeStats(apps.map((a) => ({ ...a, status: a.status as StatusId })));

  const modules: { label: string; value: number | null; href: string; note?: string }[] = [
    { label: "Profile", value: readiness.score, href: "/profile" },
    { label: "Resume", value: resumeCount ? Math.min(100, readiness.score + 5) : null, href: "/resumes", note: resumeCount ? `${resumeCount} resume${resumeCount > 1 ? "s" : ""}` : "No resume yet" },
    { label: "ATS compatibility", value: lastAts?.score ?? null, href: "/ats", note: lastAts ? "Last analysis" : "Run an analysis" },
    { label: "LinkedIn", value: linkedin.score, href: "/linkedin" },
    { label: "GitHub", value: ghScore, href: "/github", note: ghScore === null ? "Not analyzed" : undefined },
    { label: "Skills", value: pct(["skills"]), href: "/profile#skills" },
    { label: "Projects", value: pct(["projects"]), href: "/profile#projects" },
  ];
  // Overall: average of available module scores, weighted toward the profile.
  const avail = modules.filter((m) => m.value !== null) as { value: number }[];
  const overall = Math.round((readiness.score * 2 + avail.reduce((a, m) => a + m.value, 0)) / (avail.length + 2));

  return (
    <>
      <PageHeader title={`Welcome${profile.basics.firstName ? `, ${profile.basics.firstName}` : ""}`} description="Your professional readiness at a glance." />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>Professional Readiness</CardTitle><CardDescription>Across profile, resume, ATS, LinkedIn and GitHub.</CardDescription></CardHeader>
          <CardContent>
            <p className="text-4xl font-semibold tabular-nums" data-testid="readiness">{overall}<span className="text-lg text-muted-foreground"> / 100</span></p>
            <Progress value={overall} label="Readiness score" className="mt-3" />
            <ul className="mt-4 space-y-2">
              {modules.map((m) => (
                <li key={m.label} className="text-sm">
                  <Link href={m.href} className="flex items-center justify-between hover:underline"><span>{m.label}</span><span className="tabular-nums text-muted-foreground">{m.value === null ? (m.note ?? "—") : `${m.value}%`}</span></Link>
                  {m.value !== null && <Progress value={m.value} label={`${m.label} score`} className="mt-1 h-1.5" />}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle>Recommended actions</CardTitle><CardDescription>The most impactful things to do next.</CardDescription></CardHeader>
            <CardContent>
              {readiness.next.length === 0 ? (
                <ul className="space-y-2 text-sm">
                  {!resumeCount && <li className="flex items-center justify-between rounded-md border p-3"><span>Create your first resume from your profile</span><Button asChild size="sm" variant="ghost"><Link href="/resumes">Go <ArrowRight /></Link></Button></li>}
                  {!lastAts && <li className="flex items-center justify-between rounded-md border p-3"><span>Run an ATS check against a real job description</span><Button asChild size="sm" variant="ghost"><Link href="/ats">Go <ArrowRight /></Link></Button></li>}
                  {linkedin.score < 70 && <li className="flex items-center justify-between rounded-md border p-3"><span>Improve your LinkedIn headline and About section</span><Button asChild size="sm" variant="ghost"><Link href="/linkedin">Go <ArrowRight /></Link></Button></li>}
                  {resumeCount > 0 && lastAts && linkedin.score >= 70 && <li className="text-muted-foreground">You&apos;re in great shape. Keep your applications moving.</li>}
                </ul>
              ) : (
                <ul className="space-y-2">
                  {readiness.next.map((c) => (
                    <li key={c.key} className="flex items-center justify-between gap-3 rounded-md border p-3 text-sm"><span>{c.action}</span><Button asChild size="sm" variant="ghost"><Link href={c.href}>Go <ArrowRight /></Link></Button></li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between"><div><CardTitle>Applications</CardTitle><CardDescription>This month and pipeline.</CardDescription></div><Button asChild size="sm" variant="outline"><Link href="/applications">Open tracker</Link></Button></CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-sm">
              {[{ l: "Applied this month", v: appStats.thisMonth }, { l: "Active", v: appStats.active }, { l: "Interview rate", v: `${appStats.interviewRate}%` }, { l: "Offers", v: appStats.offers }].map((s) => (
                <div key={s.l} className="rounded-md border p-3"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-xl font-semibold tabular-nums">{s.v}</p></div>
              ))}
              {appStats.offers > 0 && <Badge variant="success" className="col-span-full w-fit">🎉 Offer received</Badge>}
            </CardContent>
          </Card>
        </div>
      </div>

      <h2 className="mb-3 mt-8 text-lg font-semibold">Your tools</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {NAV.filter((n) => !["/dashboard", "/settings"].includes(n.href)).map(({ href, label, icon: Icon }) => (
          <li key={href}><Link href={href} className="flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors hover:bg-muted"><Icon className="size-5 text-primary" aria-hidden /><span className="text-sm font-medium">{label}</span></Link></li>
        ))}
      </ul>

      {readiness.score === 0 && (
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
