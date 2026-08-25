"use client";

import { useRef, useState } from "react";
import { Check, Copy, ExternalLink, Globe, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Alert, Badge, PageHeader } from "@/components/ui/primitives";
import { apiJson, ApiClientError } from "@/lib/api-client";
import type { PortfolioView } from "./service";
import { PORTFOLIO_SECTIONS, PORTFOLIO_TEMPLATES, type PortfolioConfig, type PortfolioTemplateId } from "./schemas";

const SECTION_LABEL: Record<(typeof PORTFOLIO_SECTIONS)[number], string> = { about: "About", skills: "Skills", experience: "Experience", projects: "Projects", certifications: "Certifications", achievements: "Achievements", contact: "Contact" };

export function PortfolioEditor({ initial, origin, profileScore }: { initial: PortfolioView; origin: string; profileScore: number }) {
  const [p, setP] = useState(initial);
  const [slug, setSlug] = useState(initial.slug);
  const [slugError, setSlugError] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [previewKey, setPreviewKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(p);

  function patch(change: { templateId?: PortfolioTemplateId; config?: Partial<PortfolioConfig> }) {
    const next = { ...latest.current, ...(change.templateId ? { templateId: change.templateId } : {}), config: { ...latest.current.config, ...(change.config ?? {}), sections: { ...latest.current.config.sections, ...(change.config?.sections ?? {}) } } };
    latest.current = next;
    setP(next);
    setStatus("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try { setP(await apiJson.patch<PortfolioView>("/api/portfolio", { templateId: latest.current.templateId, config: latest.current.config })); setStatus("saved"); setPreviewKey((k) => k + 1); }
      catch (e) { setStatus("error"); toast.error(e instanceof ApiClientError ? e.message : "Couldn't save."); }
    }, 600);
  }

  async function saveSlug() {
    setSlugError(null);
    if (slug === p.slug) return;
    try { const v = await apiJson.patch<PortfolioView>("/api/portfolio", { slug }); setP(v); latest.current = v; setSlug(v.slug); toast.success("Address updated"); setPreviewKey((k) => k + 1); }
    catch (e) {
      if (e instanceof ApiClientError) {
        const fe = (e.details as { fieldErrors?: Record<string, string[]> })?.fieldErrors?.slug?.[0];
        setSlugError(fe ?? e.message);
      } else setSlugError("Couldn't update the address.");
    }
  }

  async function togglePublish() {
    setBusy(true);
    try { const v = await apiJson.post<PortfolioView>("/api/portfolio/publish", { published: !p.published }); setP(v); latest.current = v; toast.success(v.published ? "Portfolio is live" : "Portfolio unpublished"); }
    catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't change publish state."); }
    finally { setBusy(false); }
  }

  const publicUrl = `${origin}/p/${p.slug}`;
  const previewUrl = `/p/${p.slug}?preview=${previewKey}`;

  return (
    <>
      <PageHeader title="Portfolio" description="A public page built from your profile. Choose a template, pick what to show, publish when ready."
        actions={<>
          <span className="flex items-center gap-1 self-center text-xs text-muted-foreground" role="status">{status === "saving" && <><Loader2 className="size-3 animate-spin" /> Saving…</>}{status === "saved" && <><Check className="size-3 text-success" /> Saved</>}{status === "error" && <span className="text-destructive">Not saved</span>}</span>
          <Button variant={p.published ? "outline" : "default"} onClick={togglePublish} loading={busy}><Globe /> {p.published ? "Unpublish" : "Publish"}</Button>
        </>} />

      {profileScore < 40 && <Alert variant="warning" className="mb-4">Your profile is {profileScore}% complete — the portfolio only shows sections that have content.</Alert>}

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Address</CardTitle><CardDescription>{p.published ? <Badge variant="success">Live</Badge> : <Badge variant="secondary">Draft — only you can see it</Badge>}</CardDescription></CardHeader>
            <CardContent className="space-y-3">
              <FormField label="Public URL" htmlFor="slug" error={slugError ?? undefined} hint={publicUrl}>
                <Input value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} onBlur={saveSlug} onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), saveSlug())} />
              </FormField>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => navigator.clipboard?.writeText(publicUrl).then(() => toast.success("Link copied"))}><Copy /> Copy link</Button>
                <Button asChild size="sm" variant="ghost"><a href={`/p/${p.slug}`} target="_blank" rel="noopener"><ExternalLink /> Open</a></Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Template</CardTitle></CardHeader>
            <CardContent className="grid gap-2">
              {PORTFOLIO_TEMPLATES.map((t) => (
                <label key={t.id} className="flex cursor-pointer items-start gap-2 rounded-lg border p-2 text-sm has-[:checked]:border-primary has-[:checked]:bg-accent">
                  <input type="radio" name="template" value={t.id} checked={p.templateId === t.id} onChange={() => patch({ templateId: t.id })} className="mt-1" />
                  <span><span className="font-medium">{t.name}</span><span className="block text-xs text-muted-foreground">{t.description}</span></span>
                </label>
              ))}
              <FormField label="Accent colour" htmlFor="accent"><Input type="color" value={p.config.accent} onChange={(e) => patch({ config: { accent: e.target.value } })} className="h-10 p-1" /></FormField>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Content</CardTitle><CardDescription>Sections appear only when your profile has content for them.</CardDescription></CardHeader>
            <CardContent className="space-y-3">
              <FormField label="Tagline" htmlFor="tagline" hint="One line under your headline"><Input value={p.config.tagline} maxLength={160} onChange={(e) => patch({ config: { tagline: e.target.value } })} /></FormField>
              <ul className="grid grid-cols-2 gap-1.5">
                {PORTFOLIO_SECTIONS.map((s) => (
                  <li key={s}><label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4" checked={p.config.sections[s] !== false} onChange={(e) => patch({ config: { sections: { [s]: e.target.checked } } })} /> {SECTION_LABEL[s]}</label></li>
                ))}
              </ul>
              <div className="border-t pt-3">
                <p className="mb-1 text-sm font-medium">Privacy</p>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4" checked={p.config.showEmail} onChange={(e) => patch({ config: { showEmail: e.target.checked } })} /> Show my email publicly</label>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4" checked={p.config.showPhone} onChange={(e) => patch({ config: { showPhone: e.target.checked } })} /> Show my phone publicly</label>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="min-h-[70vh]">
          <div className="mb-2 flex items-center justify-between"><h2 className="text-sm font-medium">Preview</h2><Button size="sm" variant="ghost" onClick={() => setPreviewKey((k) => k + 1)}><RefreshCw /> Refresh</Button></div>
          <iframe key={previewKey} title="Portfolio preview" src={previewUrl} className="h-[75vh] w-full rounded-xl border bg-white" />
        </div>
      </div>
    </>
  );
}
