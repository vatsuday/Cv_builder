"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signOut } from "next-auth/react";
import { Download, KeyRound, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Alert, Badge, PageHeader, Progress } from "@/components/ui/primitives";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { changePasswordSchema, deleteAccountSchema, type ChangePasswordInput } from "./schemas";
import type { z } from "zod";

interface Prefs { dateFormat: string; country: string; locale: string; theme: string; aiDailyLimit: number; email: string; name: string | null; hasPassword: boolean; providers: string[]; memberSince: string }
interface Usage { provider: string; dailyLimit: number; usedToday: number; monthRequests: number; monthInputTokens: number; monthOutputTokens: number }

const sel = "flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm";

export function Settings({ prefs: initial, usage }: { prefs: Prefs; usage: Usage }) {
  const router = useRouter();
  const [prefs, setPrefs] = useState(initial);

  async function savePref(patch: Partial<Pick<Prefs, "dateFormat" | "country" | "locale" | "theme">>) {
    setPrefs((p) => ({ ...p, ...patch }));
    try {
      await apiJson.patch("/api/settings", patch);
      if (patch.theme) {
        const dark = patch.theme === "dark" || (patch.theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
        document.documentElement.classList.toggle("dark", dark);
        try { if (patch.theme === "system") localStorage.removeItem("theme"); else localStorage.setItem("theme", patch.theme); } catch { /* ignore */ }
      }
      toast.success("Saved");
    } catch (e) { toast.error(e instanceof ApiClientError ? e.message : "Couldn't save."); }
  }

  return (
    <>
      <PageHeader title="Settings" description="Account, preferences, privacy and AI usage." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Account</CardTitle><CardDescription>{prefs.email} · member since {new Date(prefs.memberSince).toLocaleDateString()}</CardDescription></CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p>Sign-in: {prefs.hasPassword && <Badge variant="secondary">Password</Badge>} {prefs.providers.map((p) => <Badge key={p} variant="secondary" className="ml-1 capitalize">{p}</Badge>)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Preferences</CardTitle><CardDescription>Formats used across the app.</CardDescription></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <FormField label="Theme" htmlFor="theme"><select className={sel} value={prefs.theme} onChange={(e) => savePref({ theme: e.target.value })}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></FormField>
            <FormField label="Date format" htmlFor="dateFormat"><select className={sel} value={prefs.dateFormat} onChange={(e) => savePref({ dateFormat: e.target.value })}><option value="MMM yyyy">Jan 2026</option><option value="MM/yyyy">01/2026</option><option value="yyyy-MM">2026-01</option></select></FormField>
            <FormField label="Locale" htmlFor="locale"><select className={sel} value={prefs.locale} onChange={(e) => savePref({ locale: e.target.value })}><option value="en">English</option><option value="en-IN">English (India)</option><option value="en-GB">English (UK)</option><option value="en-US">English (US)</option></select></FormField>
            <FormField label="Country" htmlFor="country"><Input value={prefs.country} maxLength={2} onChange={(e) => setPrefs((p) => ({ ...p, country: e.target.value.toUpperCase() }))} onBlur={(e) => savePref({ country: e.target.value.toUpperCase() })} placeholder="IN" /></FormField>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>AI usage</CardTitle><CardDescription>Provider: <span className="capitalize">{usage.provider}</span>{usage.provider === "mock" && " (offline mode — set ANTHROPIC_API_KEY to enable)"}</CardDescription></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div><div className="flex justify-between"><span>Today</span><span className="tabular-nums">{usage.usedToday} / {usage.dailyLimit}</span></div><Progress value={(usage.usedToday / Math.max(1, usage.dailyLimit)) * 100} label="AI usage today" className="mt-1" /></div>
            <p className="text-muted-foreground">This month: {usage.monthRequests} requests · {usage.monthInputTokens.toLocaleString()} input / {usage.monthOutputTokens.toLocaleString()} output tokens</p>
          </CardContent>
        </Card>

        {prefs.hasPassword && <PasswordCard />}

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Privacy & data</CardTitle><CardDescription>Your professional data belongs to you.</CardDescription></CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button asChild variant="outline"><a href="/api/settings/export"><Download /> Export all my data (JSON)</a></Button>
            <DeleteAccount hasPassword={prefs.hasPassword} onDeleted={() => { signOut({ redirect: false }).then(() => router.push("/")); }} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function PasswordCard() {
  const [error, setError] = useState<string | null>(null);
  const form = useForm<ChangePasswordInput>({ resolver: zodResolver(changePasswordSchema), defaultValues: { currentPassword: "", newPassword: "" } });
  const { errors, isSubmitting } = form.formState;
  async function onSubmit(v: ChangePasswordInput) {
    setError(null);
    try { await apiJson.post("/api/settings/password", v); form.reset(); toast.success("Password changed"); }
    catch (e) {
      if (e instanceof ApiClientError && e.code === "VALIDATION_ERROR") form.setError("currentPassword", { message: "Current password is incorrect" });
      else setError(e instanceof ApiClientError ? e.message : "Couldn't change password.");
    }
  }
  return (
    <Card>
      <CardHeader><CardTitle><KeyRound className="mr-1 inline size-4" />Change password</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3" noValidate>
          {error && <Alert variant="destructive">{error}</Alert>}
          <FormField label="Current password" htmlFor="currentPassword" error={errors.currentPassword?.message}><Input type="password" autoComplete="current-password" {...form.register("currentPassword")} /></FormField>
          <FormField label="New password" htmlFor="newPassword" error={errors.newPassword?.message} hint="At least 8 characters with a letter and a number."><Input type="password" autoComplete="new-password" {...form.register("newPassword")} /></FormField>
          <Button type="submit" loading={isSubmitting}>Update password</Button>
        </form>
      </CardContent>
    </Card>
  );
}

function DeleteAccount({ hasPassword, onDeleted }: { hasPassword: boolean; onDeleted: () => void }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<z.input<typeof deleteAccountSchema>>({ resolver: zodResolver(deleteAccountSchema), defaultValues: { password: hasPassword ? "" : "n/a", confirm: "" as "DELETE" } });
  const { errors, isSubmitting } = form.formState;
  // DELETE with a JSON body (password + confirmation) — plain fetch since apiJson.del has no body.
  async function submit(v: z.input<typeof deleteAccountSchema>) {
    setError(null);
    try {
      const res = await fetch("/api/settings/account", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify(v) });
      const json = await res.json();
      if (!res.ok) { if (json.error?.code === "VALIDATION_ERROR") form.setError("password", { message: "Password is incorrect" }); else setError(json.error?.message ?? "Couldn't delete the account."); return; }
      onDeleted();
    } catch { setError("Network problem. Please try again."); }
  }
  if (!open) return <Button variant="destructive" onClick={() => setOpen(true)}><Trash2 /> Delete my account</Button>;
  return (
    <form onSubmit={form.handleSubmit(submit)} className="w-full space-y-3 rounded-lg border border-destructive/40 p-4" noValidate>
      <Alert variant="destructive">This permanently deletes your profile, resumes, letters, portfolio, applications and AI conversations. It cannot be undone.</Alert>
      {error && <Alert variant="destructive">{error}</Alert>}
      {hasPassword && <FormField label="Password" htmlFor="del-password" error={errors.password?.message}><Input type="password" autoComplete="current-password" {...form.register("password")} /></FormField>}
      <FormField label='Type "DELETE" to confirm' htmlFor="del-confirm" error={errors.confirm?.message}><Input {...form.register("confirm")} /></FormField>
      <div className="flex gap-2"><Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" variant="destructive" loading={isSubmitting}>Permanently delete</Button></div>
    </form>
  );
}
