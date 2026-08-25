"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Briefcase, ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Dialog, DialogContent, ConfirmDialog } from "@/components/ui/dialog";
import { Alert, Badge, EmptyState, PageHeader } from "@/components/ui/primitives";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { formatDate } from "@/lib/utils";
import { applicationSchema, STATUSES, type ApplicationInput, type ApplicationView, type StatusId } from "./schemas";
import { computeStats, type AppStats } from "./stats";

type Opt = { id: string; title: string };
interface Props { initial: ApplicationView[]; initialStats: AppStats; resumes: Opt[]; letters: Opt[] }

const tone = (s: StatusId) => STATUSES.find((x) => x.id === s)?.tone ?? "secondary";
const label = (s: StatusId) => STATUSES.find((x) => x.id === s)?.label ?? s;
const toDateInput = (iso: string | null) => (iso ? iso.slice(0, 10) : "");

export function Applications({ initial, initialStats, resumes, letters }: Props) {
  const [apps, setApps] = useState(initial);
  const [stats, setStats] = useState(initialStats);
  const [filter, setFilter] = useState<"all" | "active" | StatusId>("all");
  const [editing, setEditing] = useState<ApplicationView | null | "new">(null);
  const [deleting, setDeleting] = useState<ApplicationView | null>(null);

  function apply(next: ApplicationView[]) { setApps(next); setStats(computeStats(next)); }

  async function changeStatus(a: ApplicationView, status: StatusId) {
    const prev = apps;
    apply(apps.map((x) => (x.id === a.id ? { ...x, status } : x)));
    try { const u = await apiJson.patch<ApplicationView>(`/api/applications/${a.id}`, { status }); apply(apps.map((x) => (x.id === a.id ? u : x))); }
    catch (e) { apply(prev); toast.error(e instanceof ApiClientError ? e.message : "Couldn't update status."); }
  }
  async function confirmDelete() {
    if (!deleting) return;
    try { await apiJson.del(`/api/applications/${deleting.id}`); apply(apps.filter((x) => x.id !== deleting.id)); toast.success("Application removed"); }
    catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't delete."); }
    finally { setDeleting(null); }
  }

  const visible = apps.filter((a) => filter === "all" ? true : filter === "active" ? ["applied", "screening", "interview", "technical"].includes(a.status) : a.status === filter);

  return (
    <>
      <PageHeader title="Applications" description="Track every application, what you sent, and where it stands." actions={<Button onClick={() => setEditing("new")}><Plus /> Add application</Button>} />

      <ul className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[{ l: "This month", v: stats.thisMonth }, { l: "Active", v: stats.active }, { l: "Response rate", v: `${stats.responseRate}%` }, { l: "Interview rate", v: `${stats.interviewRate}%` }].map((s) => (
          <li key={s.l}><Card><CardContent className="pt-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-semibold tabular-nums" data-testid={`stat-${s.l.toLowerCase().replace(/\s/g, "-")}`}>{s.v}</p></CardContent></Card></li>
        ))}
      </ul>
      {stats.offers > 0 && <Alert variant="success" className="mb-4">🎉 {stats.offers} offer{stats.offers > 1 ? "s" : ""} received.</Alert>}

      <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
        {[{ id: "all", label: `All (${apps.length})` }, { id: "active", label: `Active (${stats.active})` }, ...STATUSES.filter((s) => stats.byStatus[s.id] > 0).map((s) => ({ id: s.id, label: `${s.label} (${stats.byStatus[s.id]})` }))].map((f) => (
          <Button key={f.id} size="sm" variant={filter === f.id ? "default" : "outline"} onClick={() => setFilter(f.id as typeof filter)}>{f.label}</Button>
        ))}
      </div>

      {apps.length === 0 ? (
        <EmptyState icon={Briefcase} title="No applications yet" description="Add the jobs you've applied to (or plan to) and keep everything in one place." action={<Button onClick={() => setEditing("new")}><Plus /> Add your first application</Button>} />
      ) : visible.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing matches this filter.</p>
      ) : (
        <ul className="space-y-2">
          {visible.map((a) => (
            <li key={a.id} className="rounded-xl border bg-card p-4">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{a.role} <span className="text-muted-foreground">· {a.company}</span>{a.jobUrl && <a href={a.jobUrl} target="_blank" rel="noopener" className="ml-1 inline-block align-middle text-muted-foreground hover:text-foreground" aria-label="Open job posting"><ExternalLink className="size-3.5" /></a>}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {a.appliedAt ? `Applied ${formatDate(a.appliedAt, { day: "numeric", month: "short" })}` : "Not applied yet"}
                    {a.interviewAt && ` · Interview ${formatDate(a.interviewAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`}
                    {a.resume && ` · Resume: ${a.resume.title}`}{a.coverLetter && ` · Letter: ${a.coverLetter.title}`}
                  </p>
                  {a.notes && <p className="mt-1 line-clamp-2 text-sm">{a.notes}</p>}
                </div>
                <div className="flex items-center gap-1">
                  <Badge variant={tone(a.status)} className="hidden sm:inline-flex">{label(a.status)}</Badge>
                  <select value={a.status} onChange={(e) => changeStatus(a, e.target.value as StatusId)} className="h-8 rounded-md border bg-card px-2 text-xs" aria-label={`Status for ${a.role} at ${a.company}`}>
                    {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                  <Button size="icon" variant="ghost" onClick={() => setEditing(a)} aria-label={`Edit ${a.role} at ${a.company}`}><Pencil /></Button>
                  <Button size="icon" variant="ghost" onClick={() => setDeleting(a)} aria-label={`Delete ${a.role} at ${a.company}`}><Trash2 /></Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && <ApplicationDialog item={editing === "new" ? null : editing} resumes={resumes} letters={letters} onClose={() => setEditing(null)}
        onSaved={(saved) => { apply(editing === "new" ? [saved, ...apps] : apps.map((x) => (x.id === saved.id ? saved : x))); setEditing(null); toast.success(editing === "new" ? "Application added" : "Saved"); }} />}
      <ConfirmDialog open={Boolean(deleting)} onOpenChange={(o) => !o && setDeleting(null)} title="Remove this application?" description="This only removes the tracking entry; your resume and cover letter stay." onConfirm={confirmDelete} />
    </>
  );
}

function ApplicationDialog({ item, resumes, letters, onClose, onSaved }: { item: ApplicationView | null; resumes: Opt[]; letters: Opt[]; onClose: () => void; onSaved: (a: ApplicationView) => void }) {
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.input<typeof applicationSchema>, unknown, ApplicationInput>({
    resolver: zodResolver(applicationSchema),
    defaultValues: { company: item?.company ?? "", role: item?.role ?? "", jobUrl: item?.jobUrl ?? "", status: item?.status ?? "saved", appliedAt: toDateInput(item?.appliedAt ?? null), interviewAt: item?.interviewAt ? item.interviewAt.slice(0, 16) : "", notes: item?.notes ?? "", resumeId: item?.resume?.id ?? "", coverLetterId: item?.coverLetter?.id ?? "" },
  });
  const { errors, isSubmitting } = form.formState;
  async function onSubmit(v: ApplicationInput) {
    setError(null);
    try { onSaved(item ? await apiJson.patch<ApplicationView>(`/api/applications/${item.id}`, v) : await apiJson.post<ApplicationView>("/api/applications", v)); }
    catch (e) { setError(e instanceof ApiClientError ? e.message : "Couldn't save the application."); }
  }
  const sel = "flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm";
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={item ? "Edit application" : "Add application"}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
          {error && <Alert variant="destructive" className="sm:col-span-2">{error}</Alert>}
          <FormField label="Company" htmlFor="company" error={errors.company?.message} required><Input {...form.register("company")} /></FormField>
          <FormField label="Role" htmlFor="role" error={errors.role?.message} required><Input {...form.register("role")} /></FormField>
          <FormField label="Job URL" htmlFor="jobUrl" error={errors.jobUrl?.message} className="sm:col-span-2"><Input type="url" placeholder="https://" {...form.register("jobUrl")} /></FormField>
          <FormField label="Status" htmlFor="status"><select className={sel} {...form.register("status")}>{STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></FormField>
          <FormField label="Date applied" htmlFor="appliedAt" error={errors.appliedAt?.message}><Input type="date" {...form.register("appliedAt")} /></FormField>
          <FormField label="Interview date & time" htmlFor="interviewAt" error={errors.interviewAt?.message}><Input type="datetime-local" {...form.register("interviewAt")} /></FormField>
          <FormField label="Resume used" htmlFor="resumeId"><select className={sel} {...form.register("resumeId")}><option value="">—</option>{resumes.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select></FormField>
          <FormField label="Cover letter" htmlFor="coverLetterId" className="sm:col-span-2"><select className={sel} {...form.register("coverLetterId")}><option value="">—</option>{letters.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</select></FormField>
          <FormField label="Notes" htmlFor="notes" error={errors.notes?.message} className="sm:col-span-2"><Textarea rows={3} {...form.register("notes")} /></FormField>
          <div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" loading={isSubmitting}>{item ? "Save changes" : "Add application"}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
