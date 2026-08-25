import type { Metadata } from "next";
import { ForgotForm } from "@/features/auth/reset-forms";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPage() {
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold">Forgot your password?</h1>
      <p className="mb-5 text-sm text-muted-foreground">Enter your email and we&apos;ll send a link to reset it.</p>
      <ForgotForm />
    </>
  );
}
