"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileText, Loader2, UploadCloud, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

type Stage = "idle" | "uploading" | "reading" | "analyzing" | "done" | "error";
const ACCEPT = ".pdf,.docx,.doc,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword";
const MAX = 10 * 1024 * 1024;

interface Result { resumeId: string; title: string; sections: number; words: number; warnings: string[] }

export function UploadDropzone({ compact = false, onDone }: { compact?: boolean; onDone?: (r: Result) => void }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [over, setOver] = useState(false);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function pick(f: File | undefined) {
    setError(null); setResult(null); setStage("idle"); setProgress(0);
    if (!f) return;
    const ext = f.name.toLowerCase().split(".").pop();
    if (!["pdf", "docx", "doc"].includes(ext ?? "")) { setError("Unsupported file type. Please upload a PDF, DOCX or DOC file."); return; }
    if (f.size > MAX) { setError("File is too large. Maximum size is 10 MB."); return; }
    if (f.size === 0) { setError("That file is empty."); return; }
    setFile(f);
    start(f);
  }

  function start(f: File) {
    setStage("uploading");
    const fd = new FormData();
    fd.append("file", f);
    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;
    xhr.open("POST", "/api/uploads");
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) { const p = Math.round((e.loaded / e.total) * 100); setProgress(p); if (p >= 100) setStage("reading"); } };
    xhr.onreadystatechange = () => { if (xhr.readyState === XMLHttpRequest.HEADERS_RECEIVED) setStage("analyzing"); };
    xhr.onload = () => {
      xhrRef.current = null;
      try {
        const json = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && json.data) { setResult(json.data); setStage("done"); onDone?.(json.data); if (!onDone) router.push(`/resumes/${json.data.resumeId}`); }
        else { setStage("error"); setError(json.error?.message ?? "Upload failed. Please try again."); }
      } catch { setStage("error"); setError("Upload failed. Please try again."); }
    };
    xhr.onerror = () => { xhrRef.current = null; setStage("error"); setError("Network problem. Check your connection and try again."); };
    xhr.onabort = () => { xhrRef.current = null; setStage("idle"); setProgress(0); };
    xhr.send(fd);
  }

  function cancel() { xhrRef.current?.abort(); }
  function remove() { cancel(); setFile(null); setStage("idle"); setError(null); setResult(null); if (inputRef.current) inputRef.current.value = ""; }

  const busy = stage === "uploading" || stage === "reading" || stage === "analyzing";
  const stageText = { idle: "", uploading: `Uploading… ${progress}%`, reading: "Reading document…", analyzing: "Analyzing resume and checking ATS compatibility…", done: "Ready", error: "" }[stage];

  return (
    <div>
      {!file || stage === "error" ? (
        <label
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files?.[0]); }}
          className={cn("flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed bg-card text-center transition-colors", compact ? "p-6" : "p-10 sm:p-14", over ? "border-primary bg-accent" : "hover:bg-muted/50")}
        >
          <input ref={inputRef} type="file" accept={ACCEPT} className="sr-only" onChange={(e) => pick(e.target.files?.[0])} aria-label="Upload your CV or resume" />
          <UploadCloud className="mb-3 size-10 text-primary" aria-hidden />
          <p className="text-lg font-semibold">Upload your CV or Resume</p>
          <p className="mt-1 text-sm text-muted-foreground">Drag &amp; drop your file here, or</p>
          <span className="mt-3 inline-flex h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">Browse files</span>
          <p className="mt-4 text-xs text-muted-foreground">PDF • DOCX • DOC · up to 10 MB · stored privately, only you can access it</p>
        </label>
      ) : (
        <div className="rounded-xl border bg-card p-4">
          <div className="flex items-center gap-3">
            <FileText className="size-8 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{file.name}</p>
              <p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(0)} KB</p>
            </div>
            {busy ? <Button size="sm" variant="ghost" onClick={cancel}><X /> Cancel</Button> : <Button size="sm" variant="ghost" onClick={remove}><X /> Remove</Button>}
          </div>
          {busy && (
            <div className="mt-3" role="status" aria-live="polite">
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary transition-all" style={{ width: `${stage === "uploading" ? progress : 100}%` }} /></div>
              <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> {stageText}</p>
            </div>
          )}
          {stage === "done" && result && (
            <div className="mt-3 space-y-2 text-sm" role="status">
              <p className="flex items-center gap-2 text-success"><CheckCircle2 className="size-4" /> Ready — {result.sections} sections, {result.words} words detected.</p>
              {result.warnings.map((w, i) => <Alert key={i} variant="warning" className="py-2 text-xs">{w}</Alert>)}
              <div className="flex gap-2"><Button size="sm" onClick={() => router.push(`/resumes/${result.resumeId}`)}>Open resume</Button><Button size="sm" variant="outline" onClick={remove}>Upload another</Button></div>
            </div>
          )}
        </div>
      )}
      {error && <Alert variant="destructive" className="mt-3">{error} {file && <Button variant="link" size="sm" className="h-auto p-0" onClick={() => start(file)}>Try again</Button>}</Alert>}
    </div>
  );
}
