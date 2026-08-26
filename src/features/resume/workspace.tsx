"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, FileText, Loader2, RefreshCw, ScanSearch, Sparkles, LayoutTemplate, PencilLine, History, Trash2, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog, DialogContent } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/primitives";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { AnalysisPanel } from "@/features/ats/analysis-view";
import type { AnalysisView, ScorePoint } from "@/features/ats/content-service";
import { blankItem, blankSection, type ResumeContent } from "./content";
import type { ResumeConfig } from "./schemas";
import { EnhancePanel } from "@/features/enhance/enhance-panel";
import { TemplatePanel } from "./template-panel";
import { EditorPanel } from "./editor-panel";
import { DownloadDialog } from "./download-dialog";

export interface WorkspaceResume { id: string; title: string; targetRole: string; templateId: string; config: ResumeConfig; content: ResumeContent; sourceFile: { id: string; originalName: string } | null }
interface Version { id: string; label: string; createdAt: string }
export type Tab = "analyze" | "enhance" | "template" | "edit";

const TABS: { id: Tab; label: string; icon: typeof ScanSearch }[] = [
  { id: "analyze", label: "ATS Analysis", icon: ScanSearch },
  { id: "enhance", label: "Enhance", icon: Sparkles },
  { id: "template", label: "Template", icon: LayoutTemplate },
  { id: "edit", label: "Edit", icon: PencilLine },
];

export function ResumeWorkspace({ resume: initial, analysis, history, versions: initialVersions, initialTab = "analyze" }: {
  resume: WorkspaceResume; analysis: AnalysisView | null; history: ScorePoint[]; versions: Version[]; initialTab?: Tab;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [mobileView, setMobileView] = useState<"work" | "preview">("work");
  const [previewKey, setPreviewKey] = useState(0);
  const [previewLoading, setPreviewLoading] = useState(true);
  const [versions, setVersions] = useState(initialVersions);
  const [showVersions, setShowVersions] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [score, setScore] = useState(analysis?.analysis.score ?? null);
  // Workspace owns the live content so edits in one tab are visible to the others.
  const [content, setContent] = useState(initial.content);
  const pdfUrl = `/api/resumes/${initial.id}/pdf`;

  function refreshPreview() { setPreviewLoading(true); setPreviewKey((k) => k + 1); }

  async function saveVersion() {
    const label = window.prompt("Name this version:", "") ?? "";
    try { const v = await apiJson.post<Version>(`/api/resumes/${initial.id}/versions`, { label }); setVersions((vs) => [v, ...vs]); toast.success("Version saved"); }
    catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't save version."); }
  }
  async function restore(v: Version) {
    try { await apiJson.post(`/api/resumes/${initial.id}/versions/${v.id}/restore`, {}); setShowVersions(false); toast.success("Version restored"); router.refresh(); refreshPreview(); }
    catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't restore."); }
  }
  /** Fix-it action from the analyzer: append a confirmed skill to the Skills section. */
  async function addSkill(skill: string) {
    const next = structuredClone(content);
    let sec = next.sections.find((s) => s.type === "skills");
    if (!sec) { sec = blankSection("skills"); next.sections.push(sec); }
    let item = sec.items[0];
    if (!item) { item = blankItem(); sec.items.push(item); }
    if (!item.tags.some((t) => t.toLowerCase() === skill.toLowerCase())) item.tags.push(skill);
    await apiJson.patch(`/api/resumes/${initial.id}`, { content: next });
    setContent(next);
    refreshPreview();
    toast.success(`Added "${skill}" to Skills — re-analyze to update the match.`);
  }

  async function duplicate() {
    try { const c = await apiJson.post<{ id: string }>(`/api/resumes/${initial.id}/duplicate`, {}); router.push(`/resumes/${c.id}`); }
    catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't duplicate."); }
  }
  async function remove() {
    try { await apiJson.del(`/api/resumes/${initial.id}`); toast.success("Resume deleted"); router.push("/resumes"); }
    catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't delete."); }
  }

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm"><Link href="/resumes"><ArrowLeft /> My Resumes</Link></Button>
        <h1 className="min-w-0 flex-1 truncate text-lg font-semibold">{initial.title}</h1>
        {score !== null && <Badge variant={score >= 80 ? "success" : score >= 60 ? "warning" : "destructive"} data-testid="header-score">ATS {score}</Badge>}
        {initial.sourceFile && <Button asChild size="sm" variant="ghost"><a href={`/api/uploads/${initial.sourceFile.id}/file`}><FileText /> Original</a></Button>}
        <Button size="sm" variant="ghost" onClick={() => setShowVersions(true)}><History /> Versions ({versions.length})</Button>
        <Button size="icon" variant="ghost" onClick={duplicate} aria-label="Duplicate resume"><Copy /></Button>
        <Button size="icon" variant="ghost" onClick={() => setConfirmDelete(true)} aria-label="Delete resume"><Trash2 /></Button>
        <DownloadDialog resumeId={initial.id} />
      </div>

      <div className="mb-3 flex items-center gap-2 lg:hidden" role="tablist" aria-label="View">
        <button role="tab" aria-selected={mobileView === "work"} onClick={() => setMobileView("work")} className={cn("flex-1 rounded-md border px-3 py-1.5 text-sm", mobileView === "work" && "bg-accent")}>Workspace</button>
        <button role="tab" aria-selected={mobileView === "preview"} onClick={() => setMobileView("preview")} className={cn("flex-1 rounded-md border px-3 py-1.5 text-sm", mobileView === "preview" && "bg-accent")}>Preview</button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(360px,42%)]">
        <div className={cn(mobileView === "preview" && "hidden lg:block")}>
          <nav className="mb-4 flex gap-1 overflow-x-auto rounded-lg border bg-card p-1" role="tablist" aria-label="Resume tools">
            {TABS.map((t) => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={cn("flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-sm", tab === t.id ? "bg-accent text-accent-foreground font-medium" : "text-muted-foreground hover:bg-muted")}>
                <t.icon className="size-4" /> {t.label}
              </button>
            ))}
          </nav>
          {tab === "analyze" && <AnalysisPanel resumeId={initial.id} initial={analysis} history={history} onAnalysis={(a) => setScore(a.analysis.score)} onAddSkill={addSkill} />}
          {tab === "enhance" && <EnhancePanel resumeId={initial.id} content={content} onApplied={(c) => { setContent(c); refreshPreview(); }} />}
          {tab === "template" && <TemplatePanel resumeId={initial.id} resumeTitle={initial.title} targetRole={initial.targetRole} content={content} templateId={initial.templateId} config={initial.config} onSaved={refreshPreview} />}
          {tab === "edit" && <EditorPanel resumeId={initial.id} initial={content} onChange={setContent} onSaved={refreshPreview} />}
        </div>

        <div className={cn("min-h-[60vh]", mobileView === "work" && "hidden lg:block")}>
          <div className="mb-2 flex items-center justify-between"><h2 className="text-sm font-medium">Live preview</h2><Button size="sm" variant="ghost" onClick={refreshPreview}><RefreshCw /> Refresh</Button></div>
          <div className="relative h-[75vh] overflow-hidden rounded-xl border bg-muted lg:sticky lg:top-20">
            {previewLoading && <div className="absolute inset-0 z-10 flex items-center justify-center bg-muted/70 text-sm text-muted-foreground"><Loader2 className="mr-2 size-4 animate-spin" /> Rendering…</div>}
            <iframe key={previewKey} title="Resume preview" src={`${pdfUrl}#toolbar=0&view=FitH&r=${previewKey}`} className="h-full w-full" onLoad={() => setPreviewLoading(false)} />
          </div>
        </div>
      </div>

      <Dialog open={showVersions} onOpenChange={setShowVersions}>
        <DialogContent title="Versions" description="Restoring a version snapshots the current state first, so nothing is lost.">
          <Button size="sm" variant="outline" onClick={saveVersion} className="w-fit">Save current as version</Button>
          <ul className="divide-y">
            {versions.map((v) => (
              <li key={v.id} className="flex items-center justify-between gap-2 py-2 text-sm"><div><p className="font-medium">{v.label || "Untitled version"}</p><p className="text-xs text-muted-foreground">{new Date(v.createdAt).toLocaleString()}</p></div><Button size="sm" variant="outline" onClick={() => restore(v)}>Restore</Button></li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={confirmDelete} onOpenChange={setConfirmDelete} title="Delete this resume?" description="This removes the resume, its versions and the uploaded original. This can't be undone." onConfirm={remove} />
    </>
  );
}
