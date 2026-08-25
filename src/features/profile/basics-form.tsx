"use client";

import { useEffect, useRef, useState } from "react";
import { useForm, useWatch, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Check, CloudOff, Loader2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { TagsInput } from "@/components/ui/tags-input";
import { Button } from "@/components/ui/button";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { basicsSchema, type BasicsInput } from "./sections";

type Status = "idle" | "saving" | "saved" | "error";

/** Basics editor with debounced autosave. Only valid, changed data is sent. */
export function BasicsForm({ initial, onSaved }: { initial: BasicsInput; onSaved: (b: BasicsInput) => void }) {
  const form = useForm<z.input<typeof basicsSchema>, unknown, BasicsInput>({ resolver: zodResolver(basicsSchema), defaultValues: initial, mode: "onBlur" });
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [lastSaved, setLastSaved] = useState(JSON.stringify(initial));
  const { errors } = form.formState;
  const watched = useWatch({ control: form.control });
  const watchedKey = JSON.stringify(watched);
  const dirty = watchedKey !== lastSaved && status !== "saving";

  async function save(values: BasicsInput) {
    // Snapshot the raw form values (same shape as useWatch) so "dirty" compares like with like.
    const snapshot = JSON.stringify(form.getValues());
    if (snapshot === lastSaved) { setStatus("idle"); return; }
    setStatus("saving");
    try {
      await apiJson.patch("/api/profile", values);
      setLastSaved(snapshot);
      setStatus("saved");
      onSaved(values);
    } catch (e) {
      setStatus("error");
      setMessage(e instanceof ApiClientError ? e.message : "Couldn't save. Your edits are still here — try again.");
    }
  }

  // Debounced autosave on any change; validation errors block the save (user sees inline messages).
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (watchedKey === lastSaved) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => form.handleSubmit(save)(), 1200);
    return () => { if (timer.current) clearTimeout(timer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedKey]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty || status === "saving") e.preventDefault(); };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty, status]);

  const statusLine = (
    <span className="flex items-center gap-1 text-xs text-muted-foreground" role="status" aria-live="polite">
      {status === "saving" && <><Loader2 className="size-3 animate-spin" /> Saving…</>}
      {status === "saved" && !dirty && <><Check className="size-3 text-success" /> Saved</>}
      {dirty && status !== "error" && "Unsaved changes"}
      {status === "error" && <><CloudOff className="size-3 text-destructive" /> <span className="text-destructive">{message}</span> <Button size="sm" variant="link" className="h-auto p-0" onClick={() => form.handleSubmit(save)()}>Retry</Button></>}
    </span>
  );

  return (
    <form id="basics" className="scroll-mt-20 space-y-4" onSubmit={form.handleSubmit(save)} noValidate>
      <Card>
        <CardHeader className="flex-row items-start justify-between gap-2">
          <div><CardTitle>Personal information</CardTitle><CardDescription>How recruiters will identify and contact you.</CardDescription></div>
          {statusLine}
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <FormField label="First name" htmlFor="firstName" error={errors.firstName?.message}><Input autoComplete="given-name" {...form.register("firstName")} /></FormField>
          <FormField label="Last name" htmlFor="lastName" error={errors.lastName?.message}><Input autoComplete="family-name" {...form.register("lastName")} /></FormField>
          <FormField label="Headline" htmlFor="headline" error={errors.headline?.message} hint="e.g. Full-Stack Developer · Java, Spring Boot, React" className="sm:col-span-2"><Input {...form.register("headline")} /></FormField>
          <FormField label="Email" htmlFor="email" error={errors.email?.message}><Input type="email" autoComplete="email" {...form.register("email")} /></FormField>
          <FormField label="Phone" htmlFor="phone" error={errors.phone?.message}><Input type="tel" autoComplete="tel" {...form.register("phone")} /></FormField>
          <FormField label="City" htmlFor="city" error={errors.city?.message}><Input autoComplete="address-level2" {...form.register("city")} /></FormField>
          <FormField label="Country" htmlFor="country" error={errors.country?.message}><Input autoComplete="country-name" {...form.register("country")} /></FormField>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Summary & goals</CardTitle><CardDescription>Written in your words. AI can help polish this later — it will never invent facts.</CardDescription></CardHeader>
        <CardContent className="grid gap-4">
          <FormField label="Professional summary" htmlFor="summary" error={errors.summary?.message} hint="2–4 sentences: who you are, what you do, what you're good at."><Textarea rows={4} {...form.register("summary")} /></FormField>
          <FormField label="Career objective" htmlFor="objective" error={errors.objective?.message} hint="Optional. What you're looking for next."><Textarea rows={2} {...form.register("objective")} /></FormField>
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Target roles" htmlFor="targetRoles" hint="Press Enter to add"><Controller control={form.control} name="targetRoles" render={({ field }) => <TagsInput id="targetRoles" value={field.value ?? []} onChange={field.onChange} placeholder="Backend Developer" />} /></FormField>
            <FormField label="Target industries" htmlFor="targetIndustries"><Controller control={form.control} name="targetIndustries" render={({ field }) => <TagsInput id="targetIndustries" value={field.value ?? []} onChange={field.onChange} placeholder="FinTech" />} /></FormField>
            <FormField label="Interests" htmlFor="interests"><Controller control={form.control} name="interests" render={({ field }) => <TagsInput id="interests" value={field.value ?? []} onChange={field.onChange} placeholder="Open source" />} /></FormField>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
