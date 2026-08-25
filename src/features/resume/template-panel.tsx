"use client";

import { useState } from "react";
import { Check, Loader2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Alert, Badge } from "@/components/ui/primitives";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { TEMPLATES, isAtsTemplate, type ResumeConfig, type TemplateId } from "./schemas";

const SELECT = "flex h-9 w-full rounded-md border border-input bg-card px-2 text-sm";

export function TemplatePanel({ resumeId, templateId: initialTemplate, config: initialConfig, onSaved }: { resumeId: string; templateId: string; config: ResumeConfig; onSaved: () => void }) {
  const [templateId, setTemplateId] = useState(initialTemplate as TemplateId);
  const [config, setConfig] = useState(initialConfig);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");

  async function save(next: { templateId?: TemplateId; config?: Partial<ResumeConfig> }) {
    const t = next.templateId ?? templateId;
    const c = { ...config, ...(next.config ?? {}) };
    setTemplateId(t); setConfig(c); setStatus("saving");
    try { await apiJson.patch(`/api/resumes/${resumeId}`, { templateId: t, config: c }); setStatus("saved"); onSaved(); }
    catch (e) { setStatus("idle"); toast.error(e instanceof ApiClientError ? e.message : "Couldn't save."); }
  }

  const ats = isAtsTemplate(templateId);
  // Warn when a customization on an ATS template could hurt machine readability.
  const risky = ats && (config.fontFamily === "serif" && false); // fonts here are safe; kept for future
  const nonAtsSelected = !ats;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Your content stays the same — only the look changes.</p>
        <span className="flex items-center gap-1 text-xs text-muted-foreground" role="status">{status === "saving" && <><Loader2 className="size-3 animate-spin" /> Saving…</>}{status === "saved" && <><Check className="size-3 text-success" /> Saved</>}</span>
      </div>

      {nonAtsSelected && <Alert variant="warning" className="flex items-start gap-2"><AlertTriangle className="size-4 shrink-0" />This template is designed for human readers first and may score slightly lower with strict ATS. For automated screening, pick an ATS template.</Alert>}

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TEMPLATES.map((t) => (
          <li key={t.id}>
            <button type="button" onClick={() => save({ templateId: t.id })} className={cn("w-full rounded-lg border p-3 text-left transition-colors", templateId === t.id ? "border-primary bg-accent" : "hover:bg-muted")}>
              <div className="flex items-center justify-between gap-2"><span className="font-medium">{t.name}</span>{t.ats ? <Badge variant="success">ATS ✓</Badge> : <Badge variant="warning">Human-first</Badge>}</div>
              <span className="mt-1 block text-xs text-muted-foreground">{t.description}</span>
              <span className="mt-1 block text-[11px] text-muted-foreground">{t.category} · {t.recommended}</span>
            </button>
          </li>
        ))}
      </ul>

      <Card>
        <CardHeader><CardTitle>Customize</CardTitle><CardDescription>Fine-tune the presentation.{risky && " Some options may reduce ATS readability."}</CardDescription></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <FormField label="Font" htmlFor="ff"><select id="ff" className={SELECT} value={config.fontFamily} onChange={(e) => save({ config: { fontFamily: e.target.value as ResumeConfig["fontFamily"] } })}><option value="sans">Sans-serif</option><option value="serif">Serif</option></select></FormField>
          <FormField label="Font size" htmlFor="fs"><select id="fs" className={SELECT} value={config.fontSize} onChange={(e) => save({ config: { fontSize: e.target.value as ResumeConfig["fontSize"] } })}><option value="small">Small</option><option value="normal">Normal</option><option value="large">Large</option></select></FormField>
          <FormField label="Spacing" htmlFor="sp"><select id="sp" className={SELECT} value={config.spacing} onChange={(e) => save({ config: { spacing: e.target.value as ResumeConfig["spacing"] } })}><option value="compact">Compact</option><option value="normal">Normal</option><option value="relaxed">Relaxed</option></select></FormField>
          <FormField label="Margins" htmlFor="mg"><select id="mg" className={SELECT} value={config.margins} onChange={(e) => save({ config: { margins: e.target.value as ResumeConfig["margins"] } })}><option value="narrow">Narrow</option><option value="normal">Normal</option><option value="wide">Wide</option></select></FormField>
          <FormField label="Headings" htmlFor="hs"><select id="hs" className={SELECT} value={config.headingStyle} onChange={(e) => save({ config: { headingStyle: e.target.value as ResumeConfig["headingStyle"] } })}><option value="uppercase">Uppercase + rule</option><option value="normal">Normal + rule</option><option value="underline">Underlined</option></select></FormField>
          <FormField label="Page size" htmlFor="ps"><select id="ps" className={SELECT} value={config.pageSize} onChange={(e) => save({ config: { pageSize: e.target.value as ResumeConfig["pageSize"] } })}><option value="a4">A4</option><option value="letter">US Letter</option></select></FormField>
          <FormField label="Accent colour" htmlFor="ac" hint="Used by Modern/Tech/Creative templates."><Input id="ac" type="color" value={config.accent} onChange={(e) => save({ config: { accent: e.target.value } })} className="h-9 p-1" /></FormField>
        </CardContent>
      </Card>
    </div>
  );
}
