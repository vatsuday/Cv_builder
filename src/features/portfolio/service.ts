import { db } from "@/lib/db";
import { AppError, notFound } from "@/lib/errors";
import { getFullProfile } from "@/features/profile/service";
import { buildPortfolioData, type PortfolioData } from "./build";
import { normalizePortfolioConfig, RESERVED_SLUGS, slugify, type PortfolioConfig, type PortfolioTemplateId, type UpdatePortfolioInput } from "./schemas";

export interface PortfolioView { id: string; slug: string; templateId: PortfolioTemplateId; published: boolean; config: PortfolioConfig; updatedAt: string }

function view(row: { id: string; slug: string; templateId: string; published: boolean; config: string; updatedAt: Date }): PortfolioView {
  return { id: row.id, slug: row.slug, templateId: row.templateId as PortfolioTemplateId, published: row.published, config: normalizePortfolioConfig(safe(row.config)), updatedAt: row.updatedAt.toISOString() };
}

export async function getOrCreatePortfolio(userId: string): Promise<PortfolioView> {
  const existing = await db.portfolio.findFirst({ where: { userId } });
  if (existing) return view(existing);
  const profile = await getFullProfile(userId);
  const base = slugify(`${profile.basics.firstName} ${profile.basics.lastName}`.trim() || "me");
  let slug = base;
  for (let i = 0; i < 20; i++) {
    const taken = RESERVED_SLUGS.has(slug) || (await db.portfolio.findUnique({ where: { slug }, select: { id: true } }));
    if (!taken) break;
    slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
  }
  return view(await db.portfolio.create({ data: { userId, slug, config: JSON.stringify(normalizePortfolioConfig({})) } }));
}

export async function updatePortfolio(userId: string, input: UpdatePortfolioInput): Promise<PortfolioView> {
  const current = await getOrCreatePortfolio(userId);
  if (input.slug && input.slug !== current.slug) {
    if (RESERVED_SLUGS.has(input.slug)) throw new AppError("CONFLICT", "That address is reserved. Please choose another.");
    const taken = await db.portfolio.findUnique({ where: { slug: input.slug }, select: { id: true } });
    if (taken) throw new AppError("CONFLICT", "That address is already taken. Please choose another.");
  }
  const config = input.config ? normalizePortfolioConfig({ ...current.config, ...input.config, sections: { ...current.config.sections, ...(input.config.sections ?? {}) } }) : current.config;
  const row = await db.portfolio.update({ where: { id: current.id }, data: { ...(input.slug ? { slug: input.slug } : {}), ...(input.templateId ? { templateId: input.templateId } : {}), config: JSON.stringify(config) } });
  return view(row);
}

export async function setPublished(userId: string, published: boolean): Promise<PortfolioView> {
  const current = await getOrCreatePortfolio(userId);
  return view(await db.portfolio.update({ where: { id: current.id }, data: { published } }));
}

/** Public lookup. Unpublished portfolios are only visible to their owner (viewerUserId). */
export async function getPublicPortfolio(slug: string, viewerUserId?: string | null): Promise<{ data: PortfolioData; templateId: PortfolioTemplateId; published: boolean; isOwner: boolean }> {
  const row = await db.portfolio.findUnique({ where: { slug } });
  if (!row) throw notFound("Portfolio");
  const isOwner = Boolean(viewerUserId && viewerUserId === row.userId);
  if (!row.published && !isOwner) throw notFound("Portfolio");
  const profile = await getFullProfile(row.userId);
  return { data: buildPortfolioData(profile, normalizePortfolioConfig(safe(row.config))), templateId: row.templateId as PortfolioTemplateId, published: row.published, isOwner };
}

function safe(s: string): unknown { try { return JSON.parse(s); } catch { return {}; } }
