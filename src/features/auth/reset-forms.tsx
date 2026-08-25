"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Alert } from "@/components/ui/primitives";
import { apiJson, ApiClientError } from "@/lib/api-client";

const forgot = z.object({ email: z.string().trim().email("Enter a valid email") });
const reset = z.object({ password: z.string().min(8, "Use at least 8 characters").max(128).regex(/[A-Za-z]/, "Include at least one letter").regex(/[0-9]/, "Include at least one number") });

export function ForgotForm() {
  const [done, setDone] = useState<{ devLink?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.infer<typeof forgot>>({ resolver: zodResolver(forgot), defaultValues: { email: "" } });
  async function onSubmit(v: z.infer<typeof forgot>) {
    setError(null);
    try { setDone(await apiJson.post<{ sent: boolean; devLink?: string }>("/api/auth/forgot", v)); }
    catch (e) { setError(e instanceof ApiClientError ? e.message : "Something went wrong. Please try again."); }
  }
  if (done) return (
    <div className="space-y-3 text-sm">
      <Alert variant="success">If an account exists for that email, a reset link is on its way. It expires in 1 hour.</Alert>
      {done.devLink && <Alert variant="info">Dev mode — no mail server configured. <a className="underline" href={done.devLink} data-testid="dev-reset-link">Open the reset link</a></Alert>}
      <Link href="/login" className="text-primary underline-offset-4 hover:underline">Back to sign in</Link>
    </div>
  );
  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {error && <Alert variant="destructive">{error}</Alert>}
      <FormField label="Email" htmlFor="email" error={form.formState.errors.email?.message} required><Input type="email" autoComplete="email" {...form.register("email")} /></FormField>
      <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>Send reset link</Button>
      <p className="text-center text-sm text-muted-foreground"><Link href="/login" className="text-primary underline-offset-4 hover:underline">Back to sign in</Link></p>
    </form>
  );
}

export function ResetForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token") ?? "";
  const email = params.get("email") ?? "";
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.infer<typeof reset>>({ resolver: zodResolver(reset), defaultValues: { password: "" } });
  if (!token || !email) return <Alert variant="destructive">This reset link is incomplete. <Link href="/forgot" className="underline">Request a new one</Link>.</Alert>;
  async function onSubmit(v: z.infer<typeof reset>) {
    setError(null);
    try { await apiJson.post("/api/auth/reset", { email, token, password: v.password }); router.push("/login?reset=1"); }
    catch (e) { setError(e instanceof ApiClientError ? e.message : "Couldn't reset the password. Please try again."); }
  }
  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {error && <Alert variant="destructive">{error} <Link href="/forgot" className="underline">Request a new link</Link></Alert>}
      <p className="text-sm text-muted-foreground">Resetting password for <strong>{email}</strong></p>
      <FormField label="New password" htmlFor="password" error={form.formState.errors.password?.message} hint="At least 8 characters with a letter and a number." required><Input type="password" autoComplete="new-password" {...form.register("password")} /></FormField>
      <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>Set new password</Button>
    </form>
  );
}
