import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Briefcase, Download, FileText, LayoutTemplate, Pencil, ScanSearch, Sparkles, Trophy, UploadCloud } from "lucide-react";
import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge, Progress } from "@/components/ui/primitives";
import { listResumes } from "@/features/resume/service";
import { latestAnalysis } from "@/features/ats/content-service";
import { listApplications } from "@/features/jobs/service";
import { UploadDropzone } from "@/features/upload/upload-dropzone";
import { SampleResumeButton } from "@/features/resume/sample-resume-button";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

const QUICK_ACTIONS = [
  { href: "/ats", icon: ScanSearch, title: "Check ATS score", desc: "See how recruiters' software reads your CV", color: "from-emerald-500 to-teal-500" },
  { href: "/enhance", icon: Sparkles, title: "Enhance wording", desc: "Stronger bullets, same facts", color: "from-amber-500 to-orange-500" },
  { href: "/jobs", icon: Briefcase, title: "Find jobs that fit", desc: "Live roles ranked by match", color: "from-violet-500 to-fuchsia-500" },
  { href: "/templates", icon: LayoutTemplate, title: "Pick a template", desc: "20 ATS-safe designs", color: "from-pink-500 to-rose-500" },
];

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function DashboardPage() {
  const session = await auth();
  const userId = session!.user.id;
  const [resumes, applications] = await Promise.all([listResumes(userId), listApplications(userId)]);
  const scores = await Promise.all(resumes.slice(0, 12).map((r) => latestAnalysis(userId, r.id).then((a) => a?.analysis.score ?? null).catch(() => null)));
  const scored = scores.filter((s): s is number => s !== null);
  const best = scored.length ? Math.max(...scored) : null;
  const firstName = (session!.user.name ?? "").split(" ")[0];

  const stats = [
    { label: "Resumes", value: resumes.length, icon: FileText, color: "text-sky-600 bg-sky-500/12 dark:text-sky-300" },
    { label: "Best ATS score", value: best !== null ? `${best}` : "—", icon: Trophy, color: "text-emerald-600 bg-emerald-500/12 dark:text-emerald-300" },
    { label: "Applications", value: applications.length, icon: Briefcase, color: "text-violet-600 bg-violet-500/12 dark:text-violet-300" },
    { label: "Interviews", value: applications.filter((a) => a.status === "interviewing" || a.status === "offer").length, icon: Sparkles, color: "text-amber-600 bg-amber-500/12 dark:text-amber-300" },
  ];

  return (
    <>
      <section className="bg-brand relative mb-6 overflow-hidden rounded-2xl p-6 text-white shadow-lg shadow-primary/25 sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-10 size-48 animate-float rounded-full bg-white/10 blur-2xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 size-56 rounded-full bg-white/10 blur-3xl" aria-hidden />
        <p className="text-sm/relaxed text-white/80">{greeting()}{firstName ? `, ${firstName}` : ""} 👋</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Let&apos;s get you hired.</h1>
        <p className="mt-2 max-w-xl text-sm text-white/85">Upload your CV, fix what ATS software dislikes, and apply to roles that actually fit — all from one place.</p>
        <div className="mt-5 rounded-xl bg-white/95 p-3 text-foreground shadow-inner dark:bg-card/95"><UploadDropzone /></div>
      </section>

      <ul className="stagger mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, color }) => (
          <li key={label}>
            <Card className="h-full"><CardContent className="flex items-center gap-3 p-4">
              <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${color}`}><Icon className="size-5" aria-hidden /></span>
              <div><p className="text-2xl font-bold leading-none">{value}</p><p className="mt-1 text-xs text-muted-foreground">{label}</p></div>
            </CardContent></Card>
          </li>
        ))}
      </ul>

      <h2 className="mb-3 text-lg font-semibold">What do you want to do?</h2>
      <ul className="stagger mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {QUICK_ACTIONS.map(({ href, icon: Icon, title, desc, color }) => (
          <li key={href}>
            <Link href={href} className="card-hover group flex h-full flex-col rounded-xl border bg-card p-4">
              <span className={`mb-3 grid size-10 place-items-center rounded-lg bg-gradient-to-br ${color} text-white shadow-md`}><Icon className="size-5" aria-hidden /></span>
              <p className="font-semibold">{title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{desc}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100">Open <ArrowRight className="size-3" /></span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">My Resumes</h2>
        {resumes.length > 0 && <Button asChild size="sm" variant="ghost"><Link href="/resumes">View all <ArrowRight /></Link></Button>}
      </div>

      {resumes.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-primary/30 bg-accent/40 p-8 text-center">
          <span className="bg-brand mb-3 grid size-12 place-items-center rounded-2xl text-white"><UploadCloud className="size-6" /></span>
          <p className="font-medium">No resume yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Upload your existing CV above to get started in seconds.</p>
          <div className="mt-3"><SampleResumeButton /></div>
        </div>
      ) : (
        <ul className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {resumes.slice(0, 12).map((r, i) => {
            const s = scores[i];
            return (
              <li key={r.id}>
                <Card className="flex h-full flex-col overflow-hidden">
                  <div className={`h-1.5 bg-gradient-to-r ${s === null ? "from-slate-300 to-slate-200" : s >= 80 ? "from-emerald-500 to-teal-400" : s >= 60 ? "from-amber-500 to-yellow-400" : "from-rose-500 to-orange-400"}`} aria-hidden />
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="min-w-0 truncate"><Link href={`/resumes/${r.id}`} className="hover:text-primary">{r.title}</Link></CardTitle>
                      {s !== null && <Badge variant={s >= 80 ? "success" : s >= 60 ? "warning" : "destructive"}>ATS {s}</Badge>}
                    </div>
                    <CardDescription>{r.targetRole ? `${r.targetRole} · ` : ""}Updated {formatDate(r.updatedAt.toISOString(), { day: "numeric", month: "short", year: "numeric" })}</CardDescription>
                    {s !== null && <Progress value={s} label={`ATS score ${s}`} className="mt-2" />}
                  </CardHeader>
                  <CardContent className="mt-auto flex flex-wrap gap-1.5">
                    <Button asChild size="sm" variant="outline"><Link href={`/resumes/${r.id}?tab=edit`}><Pencil /> Edit</Link></Button>
                    <Button asChild size="sm" variant="outline"><Link href={`/resumes/${r.id}?tab=enhance`}><Sparkles /> Enhance</Link></Button>
                    <Button asChild size="sm" variant="ghost"><Link href={`/resumes/${r.id}`}><ScanSearch /> ATS</Link></Button>
                    <Button asChild size="sm" variant="ghost"><a href={`/api/resumes/${r.id}/pdf?download=1`} aria-label="Download PDF"><Download /></a></Button>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
