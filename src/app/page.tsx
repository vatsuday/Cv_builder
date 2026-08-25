import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, FileText, Sparkles, Target } from "lucide-react";
import { auth } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export default async function LandingPage() {
  const session = await auth();
  if (session?.user) redirect("/dashboard");

  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col px-6">
      <header className="flex items-center justify-between py-6">
        <span className="text-lg font-semibold">CareerOS</span>
        <nav className="flex gap-2">
          <Button asChild variant="ghost"><Link href="/login">Sign in</Link></Button>
          <Button asChild><Link href="/register">Get started</Link></Button>
        </nav>
      </header>
      <section className="flex flex-1 flex-col items-center justify-center py-16 text-center">
        <h1 className="max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
          Enter your professional story once. Use it everywhere.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-muted-foreground">
          Resumes, ATS checks, job matching, LinkedIn, portfolio and cover letters — all built from one master profile, with an AI assistant that never invents facts.
        </p>
        <Button asChild size="lg" className="mt-8">
          <Link href="/register">Create your profile <ArrowRight /></Link>
        </Button>
        <ul className="mt-16 grid w-full gap-6 text-left sm:grid-cols-3">
          {[
            { icon: FileText, t: "Tailored resumes", d: "Multiple resumes for different roles, always in sync with your profile." },
            { icon: Target, t: "ATS & job matching", d: "See exactly how you match a job description and what to improve." },
            { icon: Sparkles, t: "Honest AI copilot", d: "Suggestions that improve wording — never fabricate experience." },
          ].map(({ icon: Icon, t, d }) => (
            <li key={t} className="rounded-xl border bg-card p-5">
              <Icon className="mb-3 size-6 text-primary" />
              <h2 className="font-semibold">{t}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{d}</p>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
