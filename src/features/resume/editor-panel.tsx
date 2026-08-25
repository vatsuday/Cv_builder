"use client";

import { useRef, useState } from "react";
import { ChevronDown, ChevronUp, Check, GripVertical, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { ConfirmDialog } from "@/components/ui/dialog";
import { TagsInput } from "@/components/ui/tags-input";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { blankItem, blankSection, DEFAULT_TITLES, SECTION_TYPES, type ResumeContent, type ResumeItem, type ResumeSection, type SectionType } from "./content";

const ADDABLE: SectionType[] = ["summary", "experience", "education", "projects", "skills", "certifications", "achievements", "languages", "custom"];

export function EditorPanel({ resumeId, initial, onChange, onSaved }: { resumeId: string; initial: ResumeContent; onChange: (c: ResumeContent) => void; onSaved: () => void }) {
  const [content, setContent] = useState(initial);
  const [status, setStatus] = useState<"idle" | "dirty" | "saving" | "saved">("idle");
  const [confirmDel, setConfirmDel] = useState<{ kind: "section" | "item"; sectionId: string; itemId?: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(content);

  function commit(next: ResumeContent) {
    latest.current = next; setContent(next); onChange(next); setStatus("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try { await apiJson.patch(`/api/resumes/${resumeId}`, { content: latest.current }); setStatus("saved"); onSaved(); }
      catch (e) { setStatus("dirty"); toast.error(e instanceof ApiClientError ? e.message : "Couldn't save."); }
    }, 800);
  }
  const setHeader = (patch: Partial<ResumeContent["header"]>) => commit({ ...content, header: { ...content.header, ...patch } });
  const setSections = (sections: ResumeSection[]) => commit({ ...content, sections });
  const updateSection = (id: string, patch: Partial<ResumeSection>) => setSections(content.sections.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const updateItem = (sid: string, iid: string, patch: Partial<ResumeItem>) => setSections(content.sections.map((s) => (s.id === sid ? { ...s, items: s.items.map((i) => (i.id === iid ? { ...i, ...patch } : i)) } : s)));
  function moveSection(idx: number, dir: -1 | 1) { const next = [...content.sections]; const j = idx + dir; if (j < 0 || j >= next.length) return; [next[idx], next[j]] = [next[j], next[idx]]; setSections(next); }
  function moveItem(sid: string, idx: number, dir: -1 | 1) { const s = content.sections.find((x) => x.id === sid)!; const items = [...s.items]; const j = idx + dir; if (j < 0 || j >= items.length) return; [items[idx], items[j]] = [items[j], items[idx]]; updateSection(sid, { items }); }

  function confirmDelete() {
    if (!confirmDel) return;
    if (confirmDel.kind === "section") setSections(content.sections.filter((s) => s.id !== confirmDel.sectionId));
    else updateSection(confirmDel.sectionId, { items: content.sections.find((s) => s.id === confirmDel.sectionId)!.items.filter((i) => i.id !== confirmDel.itemId) });
    setConfirmDel(null);
  }

  const usesItems = (t: SectionType) => t !== "summary";

  return (
    <div className="space-y-4">
      <div className="sticky top-16 z-10 flex items-center justify-between rounded-lg border bg-card/95 px-3 py-1.5 text-xs backdrop-blur" role="status" aria-live="polite">
        <span className="text-muted-foreground">Changes save automatically and update the preview.</span>
        <span className="flex items-center gap-1">{status === "saving" && <><Loader2 className="size-3 animate-spin" /> Saving…</>}{status === "saved" && <><Check className="size-3 text-success" /> Saved</>}{status === "dirty" && <span className="text-destructive">Not saved</span>}</span>
      </div>

      <Card>
        <CardHeader><CardTitle>Header</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <FormField label="Full name" htmlFor="h-name"><Input value={content.header.name} onChange={(e) => setHeader({ name: e.target.value })} /></FormField>
          <FormField label="Professional title" htmlFor="h-title"><Input value={content.header.title} onChange={(e) => setHeader({ title: e.target.value })} placeholder="Backend Developer" /></FormField>
          <FormField label="Email" htmlFor="h-email"><Input type="email" value={content.header.email} onChange={(e) => setHeader({ email: e.target.value })} /></FormField>
          <FormField label="Phone" htmlFor="h-phone"><Input value={content.header.phone} onChange={(e) => setHeader({ phone: e.target.value })} /></FormField>
          <FormField label="Location" htmlFor="h-loc"><Input value={content.header.location} onChange={(e) => setHeader({ location: e.target.value })} placeholder="City, Country" /></FormField>
          <FormField label="Links" htmlFor="h-links" hint="LinkedIn, GitHub, portfolio…"><TagsInput id="h-links" value={content.header.links} onChange={(v) => setHeader({ links: v })} max={8} placeholder="linkedin.com/in/you" /></FormField>
        </CardContent>
      </Card>

      {content.sections.map((s, sIdx) => (
        <Card key={s.id}>
          <CardHeader className="flex-row items-center gap-2 pb-2">
            <div className="flex flex-col">
              <button type="button" onClick={() => moveSection(sIdx, -1)} disabled={sIdx === 0} aria-label="Move section up" className="text-muted-foreground disabled:opacity-30"><ChevronUp className="size-4" /></button>
              <button type="button" onClick={() => moveSection(sIdx, 1)} disabled={sIdx === content.sections.length - 1} aria-label="Move section down" className="text-muted-foreground disabled:opacity-30"><ChevronDown className="size-4" /></button>
            </div>
            <Input value={s.title} onChange={(e) => updateSection(s.id, { title: e.target.value })} className="h-9 flex-1 font-semibold" aria-label="Section title" />
            <Button size="icon" variant="ghost" onClick={() => setConfirmDel({ kind: "section", sectionId: s.id })} aria-label={`Delete section ${s.title}`}><Trash2 /></Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {!usesItems(s.type) ? (
              <Textarea value={s.text} onChange={(e) => updateSection(s.id, { text: e.target.value })} rows={4} aria-label="Section text" placeholder="Write your professional summary…" />
            ) : (
              <>
                {s.items.map((item, iIdx) => (
                  <div key={item.id} className="rounded-lg border p-3">
                    <div className="mb-2 flex items-center justify-end gap-1">
                      <button type="button" onClick={() => moveItem(s.id, iIdx, -1)} disabled={iIdx === 0} aria-label="Move item up" className="text-muted-foreground disabled:opacity-30"><ChevronUp className="size-4" /></button>
                      <button type="button" onClick={() => moveItem(s.id, iIdx, 1)} disabled={iIdx === s.items.length - 1} aria-label="Move item down" className="text-muted-foreground disabled:opacity-30"><ChevronDown className="size-4" /></button>
                      <Button size="icon" variant="ghost" className="size-7" onClick={() => setConfirmDel({ kind: "item", sectionId: s.id, itemId: item.id })} aria-label="Delete item"><Trash2 /></Button>
                    </div>
                    {s.type === "skills" || s.type === "languages" ? (
                      <FormField label="Items" htmlFor={`tags-${item.id}`} hint="One per entry"><TagsInput id={`tags-${item.id}`} value={item.tags} onChange={(v) => updateItem(s.id, item.id, { tags: v })} max={60} /></FormField>
                    ) : (
                      <div className="grid gap-2 sm:grid-cols-2">
                        <Input value={item.title} onChange={(e) => updateItem(s.id, item.id, { title: e.target.value })} placeholder={s.type === "education" ? "Degree" : s.type === "projects" ? "Project name" : "Title"} aria-label="Item title" />
                        <Input value={item.subtitle} onChange={(e) => updateItem(s.id, item.id, { subtitle: e.target.value })} placeholder={s.type === "education" ? "Institution" : "Company / issuer"} aria-label="Item subtitle" />
                        <Input value={item.dateRange} onChange={(e) => updateItem(s.id, item.id, { dateRange: e.target.value })} placeholder="Jan 2022 – Present" aria-label="Date range" />
                        <Input value={item.location} onChange={(e) => updateItem(s.id, item.id, { location: e.target.value })} placeholder="Location" aria-label="Location" />
                        <Textarea value={item.description} onChange={(e) => updateItem(s.id, item.id, { description: e.target.value })} rows={2} className="sm:col-span-2" placeholder="Short description (optional)" aria-label="Description" />
                        <div className="sm:col-span-2">
                          <p className="mb-1 text-xs font-medium">Bullet points</p>
                          {item.bullets.map((b, bi) => (
                            <div key={bi} className="mb-1 flex gap-1">
                              <Input value={b} onChange={(e) => updateItem(s.id, item.id, { bullets: item.bullets.map((x, k) => (k === bi ? e.target.value : x)) })} aria-label={`Bullet ${bi + 1}`} />
                              <Button size="icon" variant="ghost" onClick={() => updateItem(s.id, item.id, { bullets: item.bullets.filter((_, k) => k !== bi) })} aria-label="Delete bullet"><Trash2 /></Button>
                            </div>
                          ))}
                          <Button size="sm" variant="ghost" onClick={() => updateItem(s.id, item.id, { bullets: [...item.bullets, ""] })}><Plus /> Add bullet</Button>
                        </div>
                        <FormField label="Technologies / tags" htmlFor={`t-${item.id}`} className="sm:col-span-2"><TagsInput id={`t-${item.id}`} value={item.tags} onChange={(v) => updateItem(s.id, item.id, { tags: v })} /></FormField>
                      </div>
                    )}
                  </div>
                ))}
                {!(s.type === "skills" || s.type === "languages") || s.items.length === 0 ? (
                  <Button size="sm" variant="outline" onClick={() => updateSection(s.id, { items: [...s.items, blankItem()] })}><Plus /> Add {s.type === "skills" ? "skill group" : "item"}</Button>
                ) : null}
              </>
            )}
          </CardContent>
        </Card>
      ))}

      <Card>
        <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2"><GripVertical className="size-4 text-muted-foreground" /> Add a section</CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {ADDABLE.filter((t) => t === "custom" || !content.sections.some((s) => s.type === t)).map((t) => (
            <Button key={t} size="sm" variant="outline" onClick={() => setSections([...content.sections, blankSection(t)])}><Plus /> {DEFAULT_TITLES[t]}</Button>
          ))}
        </CardContent>
      </Card>

      <ConfirmDialog open={Boolean(confirmDel)} onOpenChange={(o) => !o && setConfirmDel(null)} title={confirmDel?.kind === "section" ? "Delete this section?" : "Delete this item?"} description="This removes it from the resume. You can undo via version history." onConfirm={confirmDelete} />
      <p className="sr-only">{SECTION_TYPES.join(",")}</p>
    </div>
  );
}
