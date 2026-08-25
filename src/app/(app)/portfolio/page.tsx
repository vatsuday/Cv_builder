import type { Metadata } from "next";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { getOrCreatePortfolio } from "@/features/portfolio/service";
import { computeReadiness, getFullProfile } from "@/features/profile/service";
import { PortfolioEditor } from "@/features/portfolio/portfolio-editor";

export const metadata: Metadata = { title: "Portfolio" };

export default async function PortfolioPage() {
  const session = await auth();
  const userId = session!.user.id;
  const [portfolio, profile, h] = await Promise.all([getOrCreatePortfolio(userId), getFullProfile(userId), headers()]);
  const proto = h.get("x-forwarded-proto") ?? "http";
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return <PortfolioEditor initial={portfolio} origin={`${proto}://${host}`} profileScore={computeReadiness(profile).score} />;
}
