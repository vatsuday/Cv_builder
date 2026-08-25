import { Suspense } from "react";
import type { Metadata } from "next";
import { ResetForm } from "@/features/auth/reset-forms";

export const metadata: Metadata = { title: "Reset password" };

export default function ResetPage() {
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold">Choose a new password</h1>
      <p className="mb-5 text-sm text-muted-foreground">Links expire after one hour.</p>
      <Suspense><ResetForm /></Suspense>
    </>
  );
}
