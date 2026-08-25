"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DndContext, closestCenter, PointerSensor, KeyboardSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowLeft, Check, Copy, Download, GripVertical, History, Loader2, Printer, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Dialog, DialogContent, ConfirmDialog } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/primitives";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { SECTIONS, type SectionKey } from "@/features/profile/sections";
import type { FullProfile } from "@/features/profile/readiness";
import { TEMPLATES, type ResumeConfig, type ResumeSectionKey, type TemplateId } from "./schemas";

interface ResumeState { id: string; title: string; targetRole: string; templateId: string; config: ResumeConfig }
interface Version { id: string; label: string; createdAt: string }

const SECTION_LABELS: Record<ResumeSectionKey, string> = { summary: "Summary", ...Object.fromEntries(Object.values(SECTIONS).map((s) => [s.key, s.label])) } as Record<ResumeSectionKey, string>;

export function ResumeEditor({ resume: initial, profile, versions: initialVersions }: { resume: ResumeState; profile: FullProfile; versions: Version[] }) {
  const router = useRouter();
  const [resume, setResume] = useState(initial);
  const [saving, setSaving] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [previewKey, setPreviewKey] = useState(0);
  const [previewLoading, setPreviewLoading] = useState(true);
  const [versions, setVersions] = useState(initialVersions);
  const [showVersions, setShowVersions] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  /** Persist a partial change (debounced) and refresh the preview after it lands. */
  function patch(change: Partial<Pick<ResumeState, "title" | "targetRole" | "templateId">> & { config?: Partial<ResumeConfig> }) {
    setResume((r) => ({ ...r, ...change, config: { ...r.config, ...(change.config ?? {}) } }));
    setSaving("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        // Send the full current config to avoid lost updates between rapid edits.
        await apiJson.patch(`/api/resumes/${resume.id}`, { ...change, config: undefined, ...(change.config ? { config: latest.current.config } : {}) });
        setSaving("saved");
        setPreviewLoading(true);
        setPreviewKey((k) => k + 1);
      } catch (e) {
        setSaving("error");
        toast.error(e instanceof ApiClientError ? e.message : "Couldn't save changes.");
      }
    }, 600);
  }
  const latest = useRef(resume);
  useEffect(() => { latest.current = resume; }, [resume]);

  const cfg = resume.config;
  const excluded = new Set(cfg.excludedItemIds);

  function toggleSection(key: ResumeSectionKey) {
    patch({ config: { sections: cfg.sections.map((s) => (s.key === key ? { ...s, enabled: !s.enabled } : s)) } });
  }
  function toggleItem(id: string) {
    const next = excluded.has(id) ? cfg.excludedItemIds.filter((x) => x !== id) : [...cfg.excludedItemIds, id];
    patch({ config: { excludedItemIds: next } });
  }
  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = cfg.sections.findIndex((s) => s.key === active.id);
    const to = cfg.sections.findIndex((s) => s.key === over.id);
    patch({ config: { sections: arrayMove(cfg.sections, from, to) } });
  }

  async function saveVersion() {
    const label = window.prompt("Label this version (optional):", "") ?? "";
    try {
      const v = await apiJson.post<Version>(`/api/resumes/${resume.id}/versions`, { label });
      setVersions((vs) => [v, ...vs]);
      toast.success("Version saved");
    } catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't save version."); }
  }
  async function restore(v: Version) {
    try {
      const r = await apiJson.post<ResumeState>(`/api/resumes/${resume.id}/versions/${v.id}/restore`, {});
      setResume({ id: r.id, title: r.title, targetRole: r.targetRole, templateId: r.templateId, config: r.config });
      setPreviewKey((k) => k + 1);
      setShowVersions(false);
      toast.success("Version restored");
    } catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't restore."); }
  }
  async function duplicate() {
    try {
      const copy = await apiJson.post<{ id: string }>(`/api/resumes/${resume.id}/duplicate`, {});
      router.push(`/resumes/${copy.id}`);
    } catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't duplicate."); }
  }
  async function remove() {
    try {
      await apiJson.del(`/api/resumes/${resume.id}`);
      router.push("/resumes");
      toast.success("Resume deleted");
    } catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't delete."); }
  }

  const pdfUrl = `/api/resumes/${resume.id}/pdf`;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm"><Link href="/resumes"><ArrowLeft /> All resumes</Link></Button>
        <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground" role="status" aria-live="polite">
          {saving === "saving" && <><Loader2 className="size-3 animate-spin" /> Saving…</>}
          {saving === "saved" && <><Check className="size-3 text-success" /> Saved</>}
          {saving === "error" && <span className="text-destructive">Not saved</span>}
        </span>
        <Button asChild size="sm"><a href={`${pdfUrl}?download=1`}><Download /> Download PDF</a></Button>
        <Button asChild size="sm" variant="outline"><a href={pdfUrl} target="_blank" rel="noopener"><Printer /> Print</a></Button>
        <Button size="sm" variant="outline" onClick={saveVersion}><History /> Save version</Button>
        <Button size="sm" variant="ghost" onClick={() => setShowVersions(true)}>History ({versions.length})</Button>
        <Button size="icon" variant="ghost" onClick={duplicate} aria-label="Duplicate resume"><Copy /></Button>
        <Button size="icon" variant="ghost" onClick={() => setConfirmDelete(true)} aria-label="Delete resume"><Trash2 /></Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent className="grid gap-3">
              <FormField label="Resume name" htmlFor="title"><Input value={resume.title} onChange={(e) => patch({ title: e.target.value })} maxLength={100} /></FormField>
              <FormField label="Target role" htmlFor="targetRole"><Input value={resume.targetRole} onChange={(e) => patch({ targetRole: e.target.value })} maxLength={100} /></FormField>
              <FormField label="Template" htmlFor="templateId">
                <select className="flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm" value={resume.templateId} onChange={(e) => patch({ templateId: e.target.value as TemplateId })}>
                  {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.name} — {t.description}</option>)}
                </select>
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Text size" htmlFor="fontSize">
                  <select className="flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm" value={cfg.fontSize} onChange={(e) => patch({ config: { fontSize: e.target.value as ResumeConfig["fontSize"] } })}>
                    <option value="small">Small</option><option value="normal">Normal</option><option value="large">Large</option>
                  </select>
                </FormField>
                <FormField label="Accent colour" htmlFor="accent"><Input type="color" value={cfg.accent} onChange={(e) => patch({ config: { accent: e.target.value } })} className="h-10 p-1" /></FormField>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Tailor for this resume</CardTitle>
              <CardDescription>Override the headline and summary for this role only. Your profile stays unchanged.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              <FormField label="Headline" htmlFor="ov-headline" hint={`Profile: ${profile.basics.headline || "—"}`}>
                <Input value={cfg.overrides.headline ?? ""} placeholder="Leave empty to use profile headline" onChange={(e) => patch({ config: { overrides: { ...cfg.overrides, headline: e.target.value || undefined } } })} maxLength={200} />
              </FormField>
              <FormField label="Summary" htmlFor="ov-summary">
                <Textarea rows={4} value={cfg.overrides.summary ?? ""} placeholder="Leave empty to use profile summary" onChange={(e) => patch({ config: { overrides: { ...cfg.overrides, summary: e.target.value || undefined } } })} maxLength={3000} />
              </FormField>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Sections</CardTitle>
              <CardDescription>Drag to reorder. Untick to hide a section or an individual item from this resume.</CardDescription>
            </CardHeader>
            <CardContent>
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                <SortableContext items={cfg.sections.map((s) => s.key)} strategy={verticalListSortingStrategy}>
                  <ul className="space-y-1.5">
                    {cfg.sections.map((s) => (
                      <SectionRow key={s.key} sectionKey={s.key} enabled={s.enabled} onToggle={() => toggleSection(s.key)}
                        items={s.key === "summary" || s.key === "socialLinks" ? [] : profile.sections[s.key as SectionKey].filter((i) => i.enabled !== false)}
                        excluded={excluded} onToggleItem={toggleItem} />
                    ))}
                  </ul>
                </SortableContext>
              </DndContext>
              <p className="mt-3 text-xs text-muted-foreground">Missing something? <Link href="/profile" className="underline">Add it to your profile</Link> and it appears here.</p>
            </CardContent>
          </Card>
        </div>

        <div className="min-h-[70vh] lg:sticky lg:top-20 lg:h-[calc(100vh-6rem)]">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-medium">Preview</h2>
            <Button size="sm" variant="ghost" onClick={() => { setPreviewLoading(true); setPreviewKey((k) => k + 1); }}><RefreshCw /> Refresh</Button>
          </div>
          <div className="relative h-full overflow-hidden rounded-xl border bg-muted">
            {previewLoading && <div className="absolute inset-0 z-10 flex items-center justify-center bg-muted/70 text-sm text-muted-foreground"><Loader2 className="mr-2 size-4 animate-spin" /> Rendering preview…</div>}
            <iframe key={previewKey} title="Resume preview" src={`${pdfUrl}#toolbar=0&view=FitH&r=${previewKey}`} className="h-full min-h-[70vh] w-full" onLoad={() => setPreviewLoading(false)} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground lg:hidden">Preview not showing? Use <a className="underline" href={pdfUrl} target="_blank" rel="noopener">Open PDF</a>.</p>
        </div>
      </div>

      <Dialog open={showVersions} onOpenChange={setShowVersions}>
        <DialogContent title="Version history" description="Restoring a version brings back its settings and section choices. Profile data is always live.">
          {versions.length === 0 ? <p className="text-sm text-muted-foreground">No saved versions yet. Use “Save version” to snapshot this resume.</p> : (
            <ul className="divide-y">
              {versions.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <div><p className="font-medium">{v.label || "Untitled version"}</p><p className="text-xs text-muted-foreground">{new Date(v.createdAt).toLocaleString()}</p></div>
                  <Button size="sm" variant="outline" onClick={() => restore(v)}>Restore</Button>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={confirmDelete} onOpenChange={setConfirmDelete} title="Delete this resume?" description="This removes the resume and its version history. Your profile is not affected." onConfirm={remove} />
    </>
  );
}

function SectionRow({ sectionKey, enabled, onToggle, items, excluded, onToggleItem }: { sectionKey: ResumeSectionKey; enabled: boolean; onToggle: () => void; items: Record<string, unknown>[]; excluded: Set<string>; onToggleItem: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: sectionKey });
  const [open, setOpen] = useState(false);
  const def = sectionKey in SECTIONS ? SECTIONS[sectionKey as SectionKey] : null;
  const label = SECTION_LABELS[sectionKey];
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn("rounded-lg border bg-card", isDragging && "opacity-60 shadow-lg")}>
      <div className="flex items-center gap-2 p-2">
        <button type="button" className="cursor-grab touch-none text-muted-foreground" aria-label={`Reorder ${label}`} {...attributes} {...listeners}><GripVertical className="size-4" /></button>
        <input type="checkbox" checked={enabled} onChange={onToggle} aria-label={`Include ${label} section`} className="size-4" />
        <span className={cn("flex-1 text-sm", !enabled && "text-muted-foreground line-through")}>{label}</span>
        {items.length > 0 && <Badge variant="secondary">{items.length - items.filter((i) => excluded.has(String(i.id))).length}/{items.length}</Badge>}
        {items.length > 0 && <Button size="sm" variant="ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open}>{open ? "Hide" : "Items"}</Button>}
      </div>
      {open && def && (
        <ul className="space-y-1 border-t px-3 py-2">
          {items.map((i) => {
            const id = String(i.id);
            return (
              <li key={id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" id={`item-${id}`} checked={!excluded.has(id)} onChange={() => onToggleItem(id)} className="size-3.5" />
                <label htmlFor={`item-${id}`} className={cn("truncate", excluded.has(id) && "text-muted-foreground line-through")}>{def.titleOf(i)}{def.subtitleOf(i) ? ` — ${def.subtitleOf(i)}` : ""}</label>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}
