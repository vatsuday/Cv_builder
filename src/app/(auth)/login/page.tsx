import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginForm } from "@/features/auth/auth-form";
import { oauthProviders } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold">Welcome back</h1>
      <p className="mb-5 text-sm text-muted-foreground">Sign in to continue building your career profile.</p>
      <Suspense>
        <LoginForm oauth={oauthProviders} />
      </Suspense>
    </>
  );
}
