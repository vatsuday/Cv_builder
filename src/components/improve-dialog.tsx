"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Alert, Badge } from "@/components/ui/primitives";
import { apiJson, ApiClientError } from "@/lib/api-client";

interface Result { original: string; improved: string; why: string[]; offline: boolean }
type Kind = "summary" | "bullet" | "description" | "headline" | "project";

/** "Improve with AI" button + transparent review dialog. Nothing is applied until the user clicks Apply. */
export function ImproveButton({ text, kind, onApply, label = "Improve with AI", size = "sm" }: { text: string; kind: Kind; onApply: (improved: string) => void; label?: string; size?: "sm" | "default" }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  async function run() {
    setOpen(true);
    setLoading(true);
    setError(null);
    setResult(null);
    try { setResult(await apiJson.post<Result>("/api/ai/improve", { text, kind })); }
    catch (e) { setError(e instanceof ApiClientError ? e.message : "The AI couldn't produce a suggestion. Please try again."); }
    finally { setLoading(false); }
  }

  return (
    <>
      <Button type="button" variant="outline" size={size} onClick={run} disabled={text.trim().length < 3}><Sparkles /> {label}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="AI suggestion" description="Review the change. Nothing is saved until you click Apply.">
          {loading && <p className="text-sm text-muted-foreground" role="status">Improving wording…</p>}
          {error && <Alert variant="destructive">{error} <Button variant="link" size="sm" className="h-auto p-0" onClick={run}>Try again</Button></Alert>}
          {result && (
            <div className="space-y-4 text-sm">
              {result.offline && <Badge variant="warning">Offline mode — basic wording fixes only</Badge>}
              <div><p className="mb-1 text-xs font-medium uppercase text-muted-foreground">Original</p><p className="rounded-md border bg-muted/40 p-3 whitespace-pre-wrap">{result.original}</p></div>
              <div><p className="mb-1 text-xs font-medium uppercase text-muted-foreground">Improved</p><p className="rounded-md border border-success/40 bg-success/5 p-3 whitespace-pre-wrap">{result.improved}</p></div>
              <div><p className="mb-1 text-xs font-medium uppercase text-muted-foreground">Why it&apos;s better</p><ul className="list-disc space-y-0.5 pl-5">{result.why.map((w, i) => <li key={i}>{w}</li>)}</ul></div>
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="ghost" onClick={() => setOpen(false)}>Reject</Button>
                <Button variant="outline" onClick={run}>Regenerate</Button>
                <Button onClick={() => { onApply(result.improved); setOpen(false); }}>Apply</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
