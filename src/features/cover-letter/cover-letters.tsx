"use client";

import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Check, Copy, Download, Loader2, Mail, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Alert, Badge, EmptyState, PageHeader } from "@/components/ui/primitives";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { cn, formatDate } from "@/lib/utils";
import { generateSchema, LENGTHS, type CoverLetterView, type GenerateInput } from "./schemas";

export function CoverLetters({ initial, resumes }: { initial: CoverLetterView[]; resumes: { id: string; title: string }[] }) {
  const [letters, setLetters] = useState(initial);
  const [active, setActive] = useState<CoverLetterView | null>(initial[0] ?? null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<CoverLetterView | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const form = useForm<z.input<typeof generateSchema>, unknown, GenerateInput>({ resolver: zodResolver(generateSchema), defaultValues: { jobTitle: "", company: "", jobText: "", length: "standard", resumeId: resumes[0]?.id } });
  const { errors, isSubmitting } = form.formState;

  async function onGenerate(values: GenerateInput) {
    setError(null);
    try {
      const l = await apiJson.post<CoverLetterView>("/api/cover-letters", { ...values, resumeId: values.resumeId || undefined });
      setLetters((xs) => [l, ...xs]);
      setActive(l);
      if (l.offline) toast.info("Offline mode: this draft uses only your profile facts. Add an AI key for a fully written letter.");
      document.getElementById("letter-editor")?.scrollIntoView({ behavior: "smooth" });
    } catch (e) { setError(e instanceof ApiClientError ? e.message : "We couldn't generate the letter. Please try again."); }
  }

  function edit(patch: Partial<Pick<CoverLetterView, "title" | "content">>) {
    if (!active) return;
    const next = { ...active, ...patch };
    setActive(next);
    setLetters((xs) => xs.map((x) => (x.id === next.id ? next : x)));
    setStatus("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try { await apiJson.patch(`/api/cover-letters/${next.id}`, patch); setStatus("saved"); }
      catch (e) { setStatus("error"); toast.error(e instanceof ApiClientError ? e.message : "Couldn't save."); }
    }, 700);
  }

  async function confirmDelete() {
    if (!deleting) return;
    try {
      await apiJson.del(`/api/cover-letters/${deleting.id}`);
      setLetters((xs) => xs.filter((x) => x.id !== deleting.id));
      if (active?.id === deleting.id) setActive(null);
      toast.success("Cover letter deleted");
    } catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't delete."); }
    finally { setDeleting(null); }
  }

  return (
    <>
      <PageHeader title="Cover Letters" description="Generate a letter from your real profile and a job description, then edit and download it." />
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>New cover letter</CardTitle><CardDescription>Only facts from your profile are used. Missing requirements are never invented.</CardDescription></CardHeader>
            <CardContent>
              <form onSubmit={form.handleSubmit(onGenerate)} className="grid gap-4 sm:grid-cols-2" noValidate>
                {error && <Alert variant="destructive" className="sm:col-span-2">{error}</Alert>}
                <FormField label="Job title" htmlFor="jobTitle" error={errors.jobTitle?.message} required><Input {...form.register("jobTitle")} /></FormField>
                <FormField label="Company" htmlFor="company" error={errors.company?.message} required><Input {...form.register("company")} /></FormField>
                <FormField label="Job description" htmlFor="jobText" error={errors.jobText?.message} required className="sm:col-span-2"><Textarea rows={7} placeholder="Paste the job description…" {...form.register("jobText")} /></FormField>
                <fieldset>
                  <legend className="mb-1.5 text-sm font-medium">Length</legend>
                  <div className="flex flex-wrap gap-2">{LENGTHS.map((l) => <label key={l.id} className="cursor-pointer rounded-md border px-3 py-1.5 text-sm has-[:checked]:border-primary has-[:checked]:bg-accent"><input type="radio" value={l.id} className="sr-only" {...form.register("length")} />{l.label}<span className="ml-1 text-xs text-muted-foreground">({l.hint})</span></label>)}</div>
                </fieldset>
                <FormField label="Use resume (optional)" htmlFor="resumeId" hint="Gives the AI the same tailored wording">
                  <select className="flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm" {...form.register("resumeId")}><option value="">Profile only</option>{resumes.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select>
                </FormField>
                <div className="sm:col-span-2 flex justify-end"><Button type="submit" loading={isSubmitting}><Mail /> {isSubmitting ? "Writing your letter…" : "Generate cover letter"}</Button></div>
              </form>
            </CardContent>
          </Card>

          {active && (
            <Card id="letter-editor" className="scroll-mt-20">
              <CardHeader className="flex-row items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <Input value={active.title} onChange={(e) => edit({ title: e.target.value })} className="text-base font-semibold" aria-label="Letter title" maxLength={120} />
                  <CardDescription className="mt-1 flex items-center gap-2"><Badge variant="secondary" className="capitalize">{active.length}</Badge>{formatDate(active.updatedAt, { day: "numeric", month: "short", year: "numeric" })}
                    <span className="flex items-center gap-1" role="status">{status === "saving" && <><Loader2 className="size-3 animate-spin" /> Saving…</>}{status === "saved" && <><Check className="size-3 text-success" /> Saved</>}{status === "error" && <span className="text-destructive">Not saved</span>}</span>
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <Textarea rows={18} value={active.content} onChange={(e) => edit({ content: e.target.value })} aria-label="Letter content" className="font-serif text-[15px] leading-relaxed" />
                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm"><a href={`/api/cover-letters/${active.id}/pdf?download=1`}><Download /> Download PDF</a></Button>
                  <Button size="sm" variant="outline" onClick={() => navigator.clipboard?.writeText(active.content).then(() => toast.success("Copied"))}><Copy /> Copy text</Button>
                  <Button size="sm" variant="ghost" onClick={() => setDeleting(active)}><Trash2 /> Delete</Button>
                  <p className="ml-auto self-center text-xs text-muted-foreground">{active.content.split(/\s+/).filter(Boolean).length} words</p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <aside>
          <Card>
            <CardHeader><CardTitle>Saved letters</CardTitle><CardDescription>{letters.length}/50</CardDescription></CardHeader>
            <CardContent>
              {letters.length === 0 ? <EmptyState icon={Mail} title="No letters yet" description="Generate your first one from a job description." className="p-6" /> : (
                <ul className="divide-y">
                  {letters.map((l) => (
                    <li key={l.id}>
                      <button type="button" onClick={() => { setActive(l); setStatus("idle"); }} className={cn("w-full py-2 text-left text-sm hover:underline", active?.id === l.id && "font-medium")}>
                        <p className="truncate">{l.title}</p><p className="text-xs text-muted-foreground">{formatDate(l.createdAt, { day: "numeric", month: "short" })} · {l.length}</p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {letters.length > 0 && <Button size="sm" variant="ghost" className="mt-2 w-full" onClick={() => document.getElementById("jobTitle")?.focus()}><RefreshCw /> New letter</Button>}
            </CardContent>
          </Card>
        </aside>
      </div>
      <ConfirmDialog open={Boolean(deleting)} onOpenChange={(o) => !o && setDeleting(null)} title="Delete this cover letter?" description="This can't be undone." onConfirm={confirmDelete} />
    </>
  );
}
