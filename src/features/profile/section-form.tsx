"use client";

import { useState } from "react";
import { useForm, useWatch, Controller, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Alert } from "@/components/ui/primitives";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { TagsInput } from "@/components/ui/tags-input";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { SectionDef } from "./sections";

type Item = Record<string, unknown>;

/** Convert a stored item into form default values (Dates -> "YYYY-MM"). */
function toFormValues(def: SectionDef, item?: Item): Item {
  const v: Item = {};
  for (const f of def.fields) {
    const raw = item?.[f.name];
    if (f.type === "month") v[f.name] = raw ? new Date(raw as string).toISOString().slice(0, 7) : "";
    else if (f.type === "tags") v[f.name] = Array.isArray(raw) ? raw : [];
    else if (f.type === "checkbox") v[f.name] = Boolean(raw);
    else if (f.type === "number") v[f.name] = raw ?? "";
    else if (f.type === "select") v[f.name] = raw ?? f.options?.[0]?.value ?? "";
    else v[f.name] = raw ?? "";
  }
  return v;
}

export function SectionForm({ def, item, open, onOpenChange, onSaved }: { def: SectionDef; item?: Item; open: boolean; onOpenChange: (o: boolean) => void; onSaved: (saved: Item) => void }) {
  const [error, setError] = useState<string | null>(null);
  // Section schemas are heterogeneous; the resolver is typed loosely and validated at runtime.
  const form = useForm<Item>({ resolver: zodResolver(def.schema as z.ZodType<Item, Item>) as unknown as Resolver<Item>, defaultValues: toFormValues(def, item), values: toFormValues(def, item) });
  const errors = form.formState.errors as Record<string, { message?: string } | undefined>;
  const isEdit = Boolean(item?.id);
  const current = useWatch({ control: form.control, name: "current" });

  async function onSubmit(values: Item) {
    setError(null);
    // "Current" position: end date is irrelevant and should be cleared.
    if (values.current === true) values.endDate = null;
    try {
      const saved = isEdit
        ? await apiJson.patch<Item>(`/api/profile/${def.key}/${item!.id}`, values)
        : await apiJson.post<Item>(`/api/profile/${def.key}`, values);
      onSaved(saved);
      onOpenChange(false);
      form.reset(toFormValues(def));
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "We couldn't save your changes. Please try again.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={`${isEdit ? "Edit" : "Add"} ${def.singular}`} description={def.description}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
          {error && <Alert variant="destructive" className="sm:col-span-2">{error}</Alert>}
          {def.fields.map((f) => {
            const id = `${def.key}-${f.name}`;
            const cls = cn(f.half ? "" : "sm:col-span-2");
            if (f.type === "checkbox") {
              return (
                <label key={f.name} className={cn("flex items-center gap-2 text-sm", "sm:col-span-2")}>
                  <input type="checkbox" className="size-4 rounded" {...form.register(f.name)} /> {f.label}
                </label>
              );
            }
            const disabled = f.name === "endDate" && current === true;
            return (
              <FormField key={f.name} label={f.label} htmlFor={id} error={errors[f.name]?.message} hint={f.hint} className={cls}>
                {f.type === "textarea" ? (
                  <Textarea placeholder={f.placeholder} {...form.register(f.name)} />
                ) : f.type === "select" ? (
                  <select className="flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm" {...form.register(f.name)}>
                    {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                ) : f.type === "tags" ? (
                  <Controller control={form.control} name={f.name} render={({ field }) => <TagsInput id={id} value={(field.value as string[]) ?? []} onChange={field.onChange} aria-invalid={errors[f.name] ? true : undefined} />} />
                ) : (
                  <Input
                    type={f.type === "month" ? "month" : f.type === "number" ? "number" : f.type === "url" ? "url" : "text"}
                    placeholder={f.placeholder ?? (f.type === "url" ? "https://" : undefined)}
                    disabled={disabled}
                    step={f.type === "number" ? "0.5" : undefined}
                    {...form.register(f.name)}
                  />
                )}
              </FormField>
            );
          })}
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" loading={form.formState.isSubmitting}>{isEdit ? "Save changes" : `Add ${def.singular}`}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
