"use client";

import { useState } from "react";
import { Download, FileText, Loader2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { scoreTone } from "@/features/ats/analysis-view";

interface Compare { original: number | null; current: number; delta: number | null }

export function DownloadDialog({ resumeId }: { resumeId: string }) {
  const [open, setOpen] = useState(false);
  const [cmp, setCmp] = useState<Compare | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pdf = `/api/resumes/${resumeId}/pdf`;
  const docx = `/api/resumes/${resumeId}/docx`;

  async function load() {
    setOpen(true);
    if (cmp) return;
    setLoading(true); setError(null);
    try { setCmp(await apiJson.get<Compare>(`/api/resumes/${resumeId}/compare`)); }
    catch (e) { setError(e instanceof ApiClientError ? e.message : "Couldn't run the final check."); }
    finally { setLoading(false); }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? load() : setOpen(false))}>
      <DialogTrigger asChild><Button size="sm"><Download /> Download</Button></DialogTrigger>
      <DialogContent title="Download resume" description="A final ATS check before you download.">
        <div className="space-y-4">
          {loading && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Running final ATS check…</p>}
          {error && <p className="text-sm text-destructive">{error}</p>}
          {cmp && (
            <div className="flex items-center justify-around rounded-lg border p-4 text-center">
              {cmp.original !== null && <div><p className="text-xs text-muted-foreground">Original</p><p className={cn("text-3xl font-semibold tabular-nums", scoreTone(cmp.original))}>{cmp.original}</p></div>}
              <div><p className="text-xs text-muted-foreground">Current</p><p className={cn("text-3xl font-semibold tabular-nums", scoreTone(cmp.current))} data-testid="final-score">{cmp.current}</p></div>
              {cmp.delta !== null && cmp.delta !== 0 && <div><p className="text-xs text-muted-foreground">Improvement</p><p className={cn("text-3xl font-semibold tabular-nums", cmp.delta > 0 ? "text-success" : "text-destructive")}>{cmp.delta > 0 ? "+" : ""}{cmp.delta}</p></div>}
            </div>
          )}
          <p className="text-xs text-muted-foreground">The downloaded file matches the preview. PDF is best for applying; DOCX if the employer asks for an editable file.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button asChild><a href={`${pdf}?download=1`}><Download /> PDF</a></Button>
            <Button asChild variant="outline"><a href={`${docx}?download=1`}><FileText /> DOCX</a></Button>
            <Button asChild variant="ghost" className="col-span-2"><a href={pdf} target="_blank" rel="noopener"><Printer /> Preview / Print</a></Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
