import type { Metadata } from "next";
import { RegisterForm } from "@/features/auth/auth-form";
import { oauthProviders } from "@/lib/auth";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold">Create your account</h1>
      <p className="mb-5 text-sm text-muted-foreground">Enter your details once. Use them everywhere.</p>
      <RegisterForm oauth={oauthProviders} />
    </>
  );
}
