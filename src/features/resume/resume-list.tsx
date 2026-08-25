"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Copy, Download, FileText, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, ConfirmDialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Alert, Badge, EmptyState, PageHeader } from "@/components/ui/primitives";
import { UploadDropzone } from "@/features/upload/upload-dropzone";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { formatDate } from "@/lib/utils";
import { createResumeSchema, type CreateResumeInput } from "./schemas";

export interface ResumeRow { id: string; title: string; templateId: string; hasSource: boolean; score: number | null; updatedAt: string }

export function ResumeList({ initial }: { initial: ResumeRow[] }) {
  const router = useRouter();
  const [resumes, setResumes] = useState(initial);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<ResumeRow | null>(null);
  const [busy, setBusy] = useState(false);

  async function duplicate(r: ResumeRow) {
    try { const c = await apiJson.post<{ id: string; title: string; templateId: string }>(`/api/resumes/${r.id}/duplicate`, {}); setResumes((xs) => [{ id: c.id, title: c.title, templateId: c.templateId, hasSource: false, score: r.score, updatedAt: new Date().toISOString() }, ...xs]); toast.success("Duplicated"); }
    catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't duplicate."); }
  }
  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try { await apiJson.del(`/api/resumes/${deleting.id}`); setResumes((xs) => xs.filter((x) => x.id !== deleting.id)); toast.success("Deleted"); setDeleting(null); }
    catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't delete."); }
    finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title="My Resumes" description="Upload your existing CV to analyze and improve it, or start a new one from scratch."
        actions={<Button variant="outline" onClick={() => setCreating(true)}><Plus /> Start from blank</Button>} />

      <div className="mb-6"><UploadDropzone compact={resumes.length > 0} /></div>

      {resumes.length === 0 ? (
        <EmptyState icon={FileText} title="No resume yet" description="Upload your CV above to get an ATS score and improvements in seconds — or start from a blank resume."
          action={<Button variant="outline" onClick={() => setCreating(true)}><Plus /> Start from blank</Button>} />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {resumes.map((r) => (
            <li key={r.id}>
              <Card className="flex h-full flex-col">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="min-w-0 truncate"><Link href={`/resumes/${r.id}`} className="hover:underline">{r.title}</Link></CardTitle>
                    {r.score !== null && <Badge variant={r.score >= 80 ? "success" : r.score >= 60 ? "warning" : "destructive"}>ATS {r.score}</Badge>}
                  </div>
                  <CardDescription>{r.hasSource ? "Uploaded" : "Created"} · updated {formatDate(r.updatedAt, { day: "numeric", month: "short" })}</CardDescription>
                </CardHeader>
                <CardContent className="mt-auto flex flex-wrap items-center gap-1">
                  <Button asChild size="sm" variant="outline"><Link href={`/resumes/${r.id}?tab=edit`}><Pencil /> Edit</Link></Button>
                  <Button asChild size="sm" variant="outline"><Link href={`/resumes/${r.id}?tab=enhance`}><Sparkles /> Enhance</Link></Button>
                  <Button asChild size="icon" variant="ghost" aria-label={`Download ${r.title}`}><a href={`/api/resumes/${r.id}/pdf?download=1`}><Download /></a></Button>
                  <Button size="icon" variant="ghost" onClick={() => duplicate(r)} aria-label={`Duplicate ${r.title}`}><Copy /></Button>
                  <Button size="icon" variant="ghost" onClick={() => setDeleting(r)} aria-label={`Delete ${r.title}`}><Trash2 /></Button>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <CreateResumeDialog open={creating} onOpenChange={setCreating} onCreated={(id) => router.push(`/resumes/${id}?tab=edit`)} />
      <ConfirmDialog open={Boolean(deleting)} onOpenChange={(o) => !o && setDeleting(null)} title={`Delete "${deleting?.title}"?`} description="This removes the resume, its versions and the uploaded original. This can't be undone." onConfirm={confirmDelete} loading={busy} />
    </>
  );
}

function CreateResumeDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: (id: string) => void }) {
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.input<typeof createResumeSchema>, unknown, CreateResumeInput>({ resolver: zodResolver(createResumeSchema), defaultValues: { title: "", targetRole: "", templateId: "ats-professional" } });
  async function onSubmit(v: CreateResumeInput) {
    setError(null);
    try { const r = await apiJson.post<{ id: string }>("/api/resumes", v); onCreated(r.id); }
    catch (e) { setError(e instanceof ApiClientError ? e.message : "Couldn't create the resume."); }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Start a blank resume" description="You'll get an empty resume to fill in. Most people upload an existing CV instead.">
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {error && <Alert variant="destructive">{error}</Alert>}
          <FormField label="Resume name" htmlFor="title" error={form.formState.errors.title?.message} required><Input placeholder="Software Developer Resume" {...form.register("title")} /></FormField>
          <FormField label="Target role" htmlFor="targetRole" hint="Optional — used by the analyzer and enhancer."><Input {...form.register("targetRole")} /></FormField>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" loading={form.formState.isSubmitting}>Create</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
