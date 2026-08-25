"use client";

import { useState } from "react";
import { Check, RefreshCw, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { Alert, Badge } from "@/components/ui/primitives";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { ResumeContent } from "@/features/resume/content";
import { collectTargets, type Suggestion } from "./shared";

type Row = Suggestion & { state: "pending" | "accepted" | "rejected"; edited: string };
const FIELD_LABEL = { summary: "Summary", bullet: "Bullet", description: "Description" } as const;

export function EnhancePanel({ resumeId, content, onApplied }: { resumeId: string; content: ResumeContent; onApplied: (c: ResumeContent) => void }) {
  const targets = collectTargets(content);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const sectionTitle = (id: string) => content.sections.find((s) => s.id === id)?.title ?? "";

  async function generate() {
    if (targets.length === 0) { setError("There's nothing to enhance yet — add a summary, experience bullets or descriptions first (Edit tab)."); return; }
    setLoading(true); setError(null);
    try {
      const suggestions = await apiJson.post<Suggestion[]>(`/api/resumes/${resumeId}/enhance`, { targets: targets.map(({ sectionId, itemId, bulletIndex, field, original }) => ({ sectionId, itemId, bulletIndex, field, original })) });
      setOffline(suggestions.some((s) => s.offline));
      setRows(suggestions.map((s) => ({ ...s, state: "pending", edited: s.improved })));
    } catch (e) { setError(e instanceof ApiClientError ? e.message : "Enhancement couldn't be completed. Please try again."); }
    finally { setLoading(false); }
  }

  async function regenerate(idx: number) {
    const r = rows![idx];
    try {
      const [s] = await apiJson.post<Suggestion[]>(`/api/resumes/${resumeId}/enhance`, { targets: [{ sectionId: r.sectionId, itemId: r.itemId, bulletIndex: r.bulletIndex, field: r.field, original: r.original }] });
      setRows((rs) => rs!.map((x, i) => (i === idx ? { ...s, state: "pending", edited: s.improved } : x)));
    } catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't regenerate."); }
  }

  function set(idx: number, patch: Partial<Row>) { setRows((rs) => rs!.map((x, i) => (i === idx ? { ...x, ...patch } : x))); }
  function setAll(state: "accepted" | "rejected") { setRows((rs) => rs!.map((x) => (x.warning || x.unchanged ? x : { ...x, state }))); }

  async function apply() {
    const accepted = rows!.filter((r) => r.state === "accepted" && r.edited.trim() && r.edited !== r.original);
    if (accepted.length === 0) { toast.info("No changes accepted."); return; }
    setApplying(true);
    try {
      const res = await apiJson.put<{ content: ResumeContent; applied: number }>(`/api/resumes/${resumeId}/enhance`, { accepted: accepted.map((r) => ({ sectionId: r.sectionId, itemId: r.itemId, bulletIndex: r.bulletIndex, field: r.field, text: r.edited.trim() })) });
      toast.success(`Applied ${res.applied} change${res.applied > 1 ? "s" : ""}. Saved as "AI Enhanced" version.`);
      onApplied(res.content);
      setRows(null);
    } catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't apply changes."); }
    finally { setApplying(false); }
  }

  if (!rows) {
    return (
      <Card>
        <CardHeader><CardTitle><Sparkles className="mr-1 inline size-4 text-primary" />Enhance my CV</CardTitle><CardDescription>AI rewrites your summary, bullets and descriptions for clarity and ATS impact. You review every change before it&apos;s applied — and it never invents facts.</CardDescription></CardHeader>
        <CardContent>
          {error && <Alert variant="destructive" className="mb-3">{error}</Alert>}
          <p className="mb-3 text-sm text-muted-foreground">{targets.length} item{targets.length === 1 ? "" : "s"} can be enhanced (summary, {content.sections.reduce((a, s) => a + s.items.reduce((b, i) => b + i.bullets.length, 0), 0)} bullets, descriptions).</p>
          <Button onClick={generate} loading={loading} disabled={targets.length === 0}><Sparkles /> {loading ? `Enhancing ${targets.length} items…` : "Enhance my CV"}</Button>
        </CardContent>
      </Card>
    );
  }

  const pending = rows.filter((r) => r.state === "pending" && !r.warning && !r.unchanged).length;
  const acceptedCount = rows.filter((r) => r.state === "accepted").length;

  return (
    <div className="space-y-3">
      {offline && <Alert variant="warning">Offline mode — basic wording fixes only. Add an ANTHROPIC_API_KEY for full enhancements.</Alert>}
      <div className="sticky top-16 z-10 flex flex-wrap items-center gap-2 rounded-lg border bg-card/95 p-2 backdrop-blur">
        <span className="text-sm text-muted-foreground">{pending} to review · {acceptedCount} accepted</span>
        <div className="ml-auto flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setAll("accepted")}>Accept all</Button>
          <Button size="sm" variant="outline" onClick={() => setAll("rejected")}>Reject all</Button>
          <Button size="sm" onClick={apply} loading={applying} disabled={acceptedCount === 0}><Check /> Apply {acceptedCount || ""}</Button>
        </div>
      </div>

      <ul className="space-y-3">
        {rows.map((r, idx) => (
          <li key={idx}>
            <Card className={cn(r.state === "accepted" && "border-success/50", r.state === "rejected" && "opacity-60")}>
              <CardContent className="space-y-2 pt-4">
                <div className="flex items-center gap-2 text-xs"><Badge variant="secondary">{FIELD_LABEL[r.field]}</Badge><span className="text-muted-foreground">{sectionTitle(r.sectionId)}</span>{r.state === "accepted" && <Badge variant="success">Accepted</Badge>}</div>
                {r.warning ? (
                  <Alert variant="warning" className="text-xs">{r.warning}</Alert>
                ) : r.unchanged ? (
                  <p className="text-sm text-muted-foreground">Already well-written — no change suggested.</p>
                ) : (
                  <>
                    <div><p className="mb-0.5 text-[11px] font-medium uppercase text-muted-foreground">Original</p><p className="rounded-md border bg-muted/40 p-2 text-sm">{r.original}</p></div>
                    <div>
                      <p className="mb-0.5 text-[11px] font-medium uppercase text-muted-foreground">Enhanced {r.state === "accepted" && "(editable)"}</p>
                      {r.state === "accepted"
                        ? <Textarea value={r.edited} onChange={(e) => set(idx, { edited: e.target.value })} rows={2} className="text-sm" aria-label="Edit enhanced text" />
                        : <p className="rounded-md border border-success/40 bg-success/5 p-2 text-sm">{r.improved}</p>}
                    </div>
                    {r.why.length > 0 && <p className="text-xs text-muted-foreground">Why: {r.why.join("; ")}</p>}
                    <div className="flex flex-wrap gap-2">
                      {r.state !== "accepted" && <Button size="sm" variant="outline" onClick={() => set(idx, { state: "accepted", edited: r.improved })}><Check /> Accept</Button>}
                      {r.state !== "rejected" && <Button size="sm" variant="ghost" onClick={() => set(idx, { state: "rejected" })}><X /> Reject</Button>}
                      {r.state === "rejected" && <Button size="sm" variant="ghost" onClick={() => set(idx, { state: "pending" })}>Undo</Button>}
                      <Button size="sm" variant="ghost" onClick={() => regenerate(idx)}><RefreshCw /> Regenerate</Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
      <div className="flex justify-end"><Button onClick={apply} loading={applying} disabled={acceptedCount === 0}><Check /> Apply {acceptedCount} change{acceptedCount === 1 ? "" : "s"}</Button></div>
    </div>
  );
}
