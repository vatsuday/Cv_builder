"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { SAMPLE_CONTENT, SAMPLE_TARGET_ROLE, SAMPLE_TITLE } from "./sample-resume";

/** One-click starter: creates a resume pre-filled with the sample persona so new
    users can feel the analyze → enhance → template loop before uploading their CV. */
export function SampleResumeButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function create() {
    setLoading(true);
    try {
      const r = await apiJson.post<{ id: string }>("/api/resumes", { title: SAMPLE_TITLE, targetRole: SAMPLE_TARGET_ROLE });
      await apiJson.patch(`/api/resumes/${r.id}`, { content: SAMPLE_CONTENT });
      toast.success("Sample resume created — explore, then delete it any time.");
      router.push(`/resumes/${r.id}`);
    } catch (e) {
      toast.error(e instanceof ApiClientError ? e.message : "Couldn't create the sample resume.");
      setLoading(false);
    }
  }

  return (
    <Button variant="outline" size="sm" loading={loading} onClick={create}>
      <Sparkles /> Try with a sample resume
    </Button>
  );
}
