import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { getPublicPortfolio } from "@/features/portfolio/service";
import { PortfolioPage } from "@/features/portfolio/templates";

export const dynamic = "force-dynamic";

async function load(slug: string) {
  const session = await auth();
  try { return await getPublicPortfolio(slug, session?.user?.id ?? null); }
  catch (e) { if (e instanceof AppError && e.code === "NOT_FOUND") return null; throw e; }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = await load(slug);
  if (!p) return { title: "Portfolio not found" };
  return { title: `${p.data.name}${p.data.headline ? ` — ${p.data.headline}` : ""}`, description: p.data.summary.slice(0, 160), robots: p.published ? undefined : { index: false, follow: false } };
}

export default async function PublicPortfolio({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await load(slug);
  if (!p) notFound();
  return <PortfolioPage data={p.data} templateId={p.templateId} previewBanner={!p.published && p.isOwner ? "Preview — this portfolio is not published yet. Only you can see it." : undefined} />;
}
