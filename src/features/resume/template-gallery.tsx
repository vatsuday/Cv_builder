"use client";

import { useEffect, useState } from "react";
import { Check, Eye, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { TEMPLATES, TEMPLATE_CATEGORIES, type TemplateCategory, type TemplateId } from "./schemas";
import { TemplatePreviewCard, type PreviewData } from "./template-preview-card";

/* Shared template gallery: filterable cards showing real-text miniature resumes
   (the user's own data when available, a sample persona otherwise). The Preview
   button opens the real PDF rendered with the user's actual resume data
   (via /api/resumes/:id/pdf?template=). */

export function TemplateGallery({ selectedId, recommended, previewResume, previewData, onUse, useLabel = "Use template" }: {
  selectedId?: TemplateId | null;
  recommended?: { id: TemplateId; reason: string } | null;
  /** Resume whose real data powers the Preview button; null disables previews. */
  previewResume: { id: string; title: string } | null;
  /** Render-ready data for the miniature card previews; falls back to a sample persona. */
  previewData?: PreviewData | null;
  onUse: (id: TemplateId) => void;
  useLabel?: string;
}) {
  const [filter, setFilter] = useState<TemplateCategory | "All">("All");
  const [preview, setPreview] = useState<TemplateId | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const shown = TEMPLATES.filter((t) => filter === "All" || t.category === filter);
  const previewMeta = preview ? TEMPLATES.find((t) => t.id === preview) : null;

  // The PDF iframe swallows key events once focused, so Escape stops reaching the
  // dialog. Listen at the window level and pull focus back out after the PDF loads.
  useEffect(() => {
    if (preview === null) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setPreview(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [preview]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter templates">
        {(["All", ...TEMPLATE_CATEGORIES] as const).map((c) => (
          <Button key={c} type="button" size="sm" variant={filter === c ? "default" : "outline"} onClick={() => setFilter(c)}>{c}</Button>
        ))}
      </div>

      {recommended && (
        <div className="flex items-center gap-2 rounded-lg border border-primary/40 bg-accent/50 px-3 py-2 text-sm">
          <Sparkles className="size-4 shrink-0 text-primary" />
          <span><span className="font-medium">Recommended: {TEMPLATES.find((t) => t.id === recommended.id)?.name}</span> — {recommended.reason}.</span>
        </div>
      )}

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {shown.map((t) => {
          const selected = selectedId === t.id;
          return (
            <li key={t.id}>
              <div className={cn("group flex h-full flex-col rounded-lg border p-3 transition-colors", selected ? "border-primary bg-accent" : "hover:border-muted-foreground/40")}>
                <TemplatePreviewCard id={t.id} data={previewData} className="mb-2 w-full" />
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium leading-tight">{t.name}</span>
                  {t.ats ? <Badge variant="success">ATS ✓</Badge> : <Badge variant="warning">Human-first</Badge>}
                </div>
                <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
                  <Badge variant="secondary">{t.category}</Badge>
                  {recommended?.id === t.id && <Badge variant="success">Recommended</Badge>}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{t.description}</p>
                <div className="mt-auto flex flex-wrap gap-2 pt-3">
                  <Button type="button" size="sm" variant="outline" className="min-w-[7rem] flex-1" aria-label={`Preview ${t.name}`} disabled={!previewResume} title={previewResume ? `Preview with your “${previewResume.title}” data` : "Upload a resume to preview with your data"} onClick={() => { setPreviewLoading(true); setPreview(t.id); }}>
                    <Eye /> Preview
                  </Button>
                  <Button type="button" size="sm" className="min-w-[7rem] flex-1" aria-label={`Use ${t.name} template`} disabled={selected} onClick={() => onUse(t.id)}>
                    {selected ? <><Check /> In use</> : useLabel}
                  </Button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <Dialog open={preview !== null} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent title={previewMeta ? `${previewMeta.name} — preview` : "Preview"} description={previewResume ? `Rendered with your “${previewResume.title}” data. Your content is unchanged.` : undefined} className="max-w-3xl">
          {preview && previewResume && (
            <div className="relative h-[70vh]">
              {previewLoading && <div className="absolute inset-0 flex items-center justify-center"><Loader2 className="size-6 animate-spin text-muted-foreground" /></div>}
              <iframe title="Template preview" src={`/api/resumes/${previewResume.id}/pdf?template=${preview}#toolbar=0`} className="h-full w-full rounded-md border" onLoad={() => { setPreviewLoading(false); document.getElementById("tpl-preview-close")?.focus(); }} />
            </div>
          )}
          {preview && previewResume && (
            <div className="mt-3 flex justify-end gap-2">
              <Button id="tpl-preview-close" type="button" variant="outline" onClick={() => setPreview(null)}>Close</Button>
              <Button type="button" onClick={() => { onUse(preview); setPreview(null); }}>{useLabel}</Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
