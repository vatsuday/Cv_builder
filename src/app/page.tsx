import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Briefcase, FileText, ScanSearch, Sparkles } from "lucide-react";
import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";

const FEATURES = [
  { icon: FileText, t: "Tailored resumes", d: "Multiple resumes for different roles, 20 ATS-safe templates, PDF and DOCX export.", color: "from-sky-500 to-blue-500" },
  { icon: ScanSearch, t: "ATS score & fixes", d: "See exactly how applicant-tracking software reads your CV and what to change.", color: "from-emerald-500 to-teal-500" },
  { icon: Briefcase, t: "Jobs that fit you", d: "Live listings ranked against your skills — apply in one click and track every application.", color: "from-violet-500 to-fuchsia-500" },
  { icon: Sparkles, t: "Honest AI copilot", d: "Suggestions that sharpen wording — never fabricate experience.", color: "from-amber-500 to-orange-500" },
];

export default async function LandingPage() {
  const session = await auth();
  if (session?.user) redirect("/dashboard");

  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col px-6">
      <header className="flex items-center justify-between py-6">
        <span className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <span className="bg-brand grid size-8 place-items-center rounded-lg text-white"><Sparkles className="size-4" aria-hidden /></span>
          Career<span className="text-gradient">OS</span>
        </span>
        <nav className="flex gap-2">
          <Button asChild variant="ghost"><Link href="/login">Sign in</Link></Button>
          <Button asChild><Link href="/register">Get started</Link></Button>
        </nav>
      </header>

      <section className="flex flex-1 flex-col items-center justify-center py-16 text-center">
        <span className="animate-fade-up mb-5 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">
          <span className="size-1.5 animate-pulse rounded-full bg-primary" /> Free · runs offline · no data sold
        </span>
        <h1 className="animate-fade-up max-w-3xl text-4xl font-bold tracking-tight sm:text-6xl" style={{ animationDelay: "60ms" }}>
          Your CV, <span className="text-gradient">ATS-ready</span> and matched to real jobs.
        </h1>
        <p className="animate-fade-up mt-5 max-w-xl text-lg text-muted-foreground" style={{ animationDelay: "120ms" }}>
          Upload once. We score it the way recruiters&apos; software does, help you fix it, and show you roles you actually fit.
        </p>
        <div className="animate-fade-up mt-8 flex flex-wrap justify-center gap-3" style={{ animationDelay: "180ms" }}>
          <Button asChild size="lg"><Link href="/register">Create your profile <ArrowRight /></Link></Button>
          <Button asChild size="lg" variant="outline"><Link href="/login">I already have an account</Link></Button>
        </div>

        <ul className="stagger mt-16 grid w-full gap-5 text-left sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, t, d, color }) => (
            <li key={t} className="card-hover rounded-xl border bg-card p-5">
              <span className={`mb-3 grid size-10 place-items-center rounded-lg bg-gradient-to-br ${color} text-white shadow-md`}><Icon className="size-5" aria-hidden /></span>
              <h2 className="font-semibold">{t}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{d}</p>
            </li>
          ))}
        </ul>
      </section>

      <footer className="py-6 text-center text-xs text-muted-foreground">CareerOS · Built for people, not for keyword-stuffing.</footer>
    </main>
  );
}
