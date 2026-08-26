"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LayoutTemplate } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/primitives";
import { apiJson, ApiClientError } from "@/lib/api-client";
import type { TemplateId } from "./schemas";
import { recommendTemplate } from "./recommend";
import { TemplateGallery } from "./template-gallery";

/** Template library. Applying a template only changes presentation — content is preserved. */
export function TemplatesLanding({ resumes }: { resumes: { id: string; title: string; targetRole: string }[] }) {
  const router = useRouter();
  const [activeId, setActiveId] = useState(resumes[0]?.id ?? null);
  const active = resumes.find((r) => r.id === activeId) ?? null;

  async function useTemplate(id: TemplateId) {
    if (!active) return;
    try {
      await apiJson.patch(`/api/resumes/${active.id}`, { templateId: id });
      toast.success("Template applied — your content is unchanged.");
      router.push(`/resumes/${active.id}?tab=template`);
    } catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't apply template."); }
  }

  return (
    <>
      <PageHeader title="Templates" description="Every template keeps your content identical — only the presentation changes. ATS templates are safest for automated screening." />
      {resumes.length === 0 ? (
        <div className="mb-6">
          <EmptyState icon={LayoutTemplate} title="Upload a resume to preview and apply templates" description="Previews use your real resume data — no dummy content." action={<Button asChild><Link href="/resumes">Upload CV</Link></Button>} />
        </div>
      ) : (
        <Card className="mb-6">
          <CardContent className="flex flex-wrap items-center gap-2 pt-5">
            <span className="text-sm font-medium">Preview and apply with:</span>
            {resumes.map((r) => <Button key={r.id} size="sm" variant={r.id === activeId ? "default" : "outline"} onClick={() => setActiveId(r.id)}>{r.title}</Button>)}
          </CardContent>
        </Card>
      )}
      <TemplateGallery
        recommended={active ? recommendTemplate(active.targetRole) : null}
        previewResume={active}
        onUse={useTemplate}
        useLabel="Use template"
      />
    </>
  );
}
