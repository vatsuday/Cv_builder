"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signIn } from "next-auth/react";
import { Code2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/ui/form-field";
import { Alert } from "@/components/ui/primitives";
import { apiJson, ApiClientError } from "@/lib/api-client";
import { loginSchema, registerSchema, type LoginInput, type RegisterInput } from "./schemas";

function safeNext(raw: string | null) {
  // Only allow same-origin relative paths.
  return raw && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/dashboard";
}

export function LoginForm({ oauth }: { oauth: { github: boolean; google: boolean } }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [error, setError] = useState<string | null>(params.get("error") ? "Sign-in failed. Please try again." : null);
  const form = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });

  async function onSubmit(values: LoginInput) {
    setError(null);
    const res = await signIn("credentials", { ...values, redirect: false });
    if (res?.error) {
      setError("Incorrect email or password.");
      return;
    }
    router.push(next);
    router.refresh();
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {error && <Alert variant="destructive">{error}</Alert>}
      <FormField label="Email" htmlFor="email" error={form.formState.errors.email?.message} required>
        <Input type="email" autoComplete="email" {...form.register("email")} />
      </FormField>
      <FormField label="Password" htmlFor="password" error={form.formState.errors.password?.message} required>
        <Input type="password" autoComplete="current-password" {...form.register("password")} />
      </FormField>
      {params.get("reset") === "1" && !error && <Alert variant="success">Password updated. Sign in with your new password.</Alert>}
      <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>Sign in</Button>
      <OAuthButtons oauth={oauth} next={next} />
      <p className="text-center text-sm text-muted-foreground">
        <Link href="/forgot" className="text-primary underline-offset-4 hover:underline">Forgot password?</Link> · New here? <Link href="/register" className="text-primary underline-offset-4 hover:underline">Create an account</Link>
      </p>
    </form>
  );
}

export function RegisterForm({ oauth }: { oauth: { github: boolean; google: boolean } }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<RegisterInput>({ resolver: zodResolver(registerSchema), defaultValues: { name: "", email: "", password: "" } });

  async function onSubmit(values: RegisterInput) {
    setError(null);
    try {
      await apiJson.post("/api/auth/register", values);
      const res = await signIn("credentials", { email: values.email, password: values.password, redirect: false });
      if (res?.error) {
        router.push("/login");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "We couldn't create your account. Please try again.");
    }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {error && <Alert variant="destructive">{error}</Alert>}
      <FormField label="Full name" htmlFor="name" error={form.formState.errors.name?.message} required>
        <Input autoComplete="name" {...form.register("name")} />
      </FormField>
      <FormField label="Email" htmlFor="email" error={form.formState.errors.email?.message} required>
        <Input type="email" autoComplete="email" {...form.register("email")} />
      </FormField>
      <FormField label="Password" htmlFor="password" error={form.formState.errors.password?.message} hint="At least 8 characters with a letter and a number." required>
        <Input type="password" autoComplete="new-password" {...form.register("password")} />
      </FormField>
      <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>Create account</Button>
      <OAuthButtons oauth={oauth} next="/dashboard" />
      <p className="text-center text-sm text-muted-foreground">
        Already have an account? <Link href="/login" className="text-primary underline-offset-4 hover:underline">Sign in</Link>
      </p>
    </form>
  );
}

function OAuthButtons({ oauth, next }: { oauth: { github: boolean; google: boolean }; next: string }) {
  if (!oauth.github && !oauth.google) return null;
  return (
    <div className="space-y-2">
      <div className="relative py-1 text-center text-xs text-muted-foreground"><span className="bg-card px-2">or continue with</span><div className="absolute inset-x-0 top-1/2 -z-10 border-t" /></div>
      {oauth.github && (
        <Button type="button" variant="outline" className="w-full" onClick={() => signIn("github", { callbackUrl: next })}>
          <Code2 /> GitHub
        </Button>
      )}
      {oauth.google && (
        <Button type="button" variant="outline" className="w-full" onClick={() => signIn("google", { callbackUrl: next })}>
          Google
        </Button>
      )}
    </div>
  );
}
