"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Copy, FileText, Plus, Trash2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, ConfirmDialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Alert, Badge, EmptyState, PageHeader } from "@/components/ui/primitives";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { formatDate } from "@/lib/utils";
import { createResumeSchema, TEMPLATES, type CreateResumeInput } from "./schemas";
import { UploadDropzone } from "@/features/upload/upload-dropzone";

export interface ResumeSummary { id: string; title: string; targetRole: string; templateId: string; createdAt: string; updatedAt: string }

export function ResumeList({ initial, profileScore, targetRoles }: { initial: ResumeSummary[]; profileScore: number; targetRoles: string[] }) {
  const router = useRouter();
  const [resumes, setResumes] = useState(initial);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<ResumeSummary | null>(null);
  const [busy, setBusy] = useState(false);

  async function duplicate(r: ResumeSummary) {
    try {
      const copy = await apiJson.post<ResumeSummary>(`/api/resumes/${r.id}/duplicate`, {});
      setResumes((xs) => [copy, ...xs]);
      toast.success("Resume duplicated");
    } catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't duplicate."); }
  }
  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await apiJson.del(`/api/resumes/${deleting.id}`);
      setResumes((xs) => xs.filter((x) => x.id !== deleting.id));
      toast.success("Resume deleted");
      setDeleting(null);
    } catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't delete."); }
    finally { setBusy(false); }
  }

  return (
    <>
      <PageHeader title="My Resumes" description="Upload your existing CV to analyze and improve it, or start a new one from scratch."
        actions={<Button variant="outline" onClick={() => setCreating(true)}><Plus /> Start from blank</Button>} />
      <div className="mb-6"><UploadDropzone compact={resumes.length > 0} /></div>

      {profileScore < 40 && (
        <Alert variant="warning" className="mb-4 flex items-start gap-2">
          <AlertTriangle className="size-4 shrink-0" />
          <span>Your profile is {profileScore}% complete. Resumes are built from it, so <Link href="/profile" className="underline">adding more to your profile</Link> will make every resume stronger.</span>
        </Alert>
      )}

      {resumes.length === 0 ? (
        <EmptyState icon={FileText} title="No resume yet" description="Upload your CV above to get an ATS score and improvements in seconds — or start from a blank resume."
          action={<Button variant="outline" onClick={() => setCreating(true)}><Plus /> Start from blank</Button>} />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {resumes.map((r) => (
            <li key={r.id}>
              <Card className="flex h-full flex-col">
                <CardHeader>
                  <CardTitle><Link href={`/resumes/${r.id}`} className="hover:underline">{r.title}</Link></CardTitle>
                  <CardDescription>{r.targetRole || "No target role"}</CardDescription>
                </CardHeader>
                <CardContent className="mt-auto flex items-center justify-between gap-2">
                  <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                    <Badge variant="secondary" className="w-fit capitalize">{r.templateId}</Badge>
                    <span>Updated {formatDate(r.updatedAt, { day: "numeric", month: "short", year: "numeric" })}</span>
                  </div>
                  <div className="flex gap-0.5">
                    <Button asChild size="sm" variant="outline"><Link href={`/resumes/${r.id}`}>Open</Link></Button>
                    <Button size="icon" variant="ghost" onClick={() => duplicate(r)} aria-label={`Duplicate ${r.title}`}><Copy /></Button>
                    <Button size="icon" variant="ghost" onClick={() => setDeleting(r)} aria-label={`Delete ${r.title}`}><Trash2 /></Button>
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <CreateResumeDialog open={creating} onOpenChange={setCreating} targetRoles={targetRoles} onCreated={(r) => router.push(`/resumes/${r.id}`)} />
      <ConfirmDialog open={Boolean(deleting)} onOpenChange={(o) => !o && setDeleting(null)} title={`Delete "${deleting?.title}"?`} description="This removes the resume and its version history. Your profile data is not affected." onConfirm={confirmDelete} loading={busy} />
    </>
  );
}

function CreateResumeDialog({ open, onOpenChange, targetRoles, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; targetRoles: string[]; onCreated: (r: ResumeSummary) => void }) {
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.input<typeof createResumeSchema>, unknown, CreateResumeInput>({ resolver: zodResolver(createResumeSchema), defaultValues: { title: "", targetRole: targetRoles[0] ?? "", templateId: "modern" } });
  const { errors } = form.formState;

  async function onSubmit(v: CreateResumeInput) {
    setError(null);
    try { onCreated(await apiJson.post<ResumeSummary>("/api/resumes", v)); }
    catch (e) { setError(e instanceof ApiClientError ? e.message : "Couldn't create the resume."); }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="New resume" description="Name it after the role you're targeting, e.g. “Java Developer”.">
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {error && <Alert variant="destructive">{error}</Alert>}
          <FormField label="Resume name" htmlFor="title" error={errors.title?.message} required><Input placeholder="Backend Developer Resume" {...form.register("title")} /></FormField>
          <FormField label="Target role" htmlFor="targetRole" error={errors.targetRole?.message} hint="Used by ATS analysis and the AI assistant."><Input list="target-roles" {...form.register("targetRole")} /></FormField>
          <datalist id="target-roles">{targetRoles.map((r) => <option key={r} value={r} />)}</datalist>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Template</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {TEMPLATES.map((t) => (
                <label key={t.id} className="cursor-pointer rounded-lg border p-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-accent">
                  <input type="radio" value={t.id} className="sr-only" {...form.register("templateId")} />
                  <span className="font-medium">{t.name}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">{t.description}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={form.formState.isSubmitting}>Create resume</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
