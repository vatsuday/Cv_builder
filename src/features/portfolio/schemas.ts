import { z } from "zod";

export const PORTFOLIO_TEMPLATES = [
  { id: "developer", name: "Developer", description: "Dark, code-forward, projects first." },
  { id: "minimal", name: "Minimal", description: "White space, serif headings, calm." },
  { id: "corporate", name: "Corporate", description: "Navy accents, formal, experience first." },
  { id: "creative", name: "Creative", description: "Bold colour blocks and large type." },
  { id: "modern", name: "Modern Tech", description: "Gradient hero, cards, rounded UI." },
] as const;
export type PortfolioTemplateId = (typeof PORTFOLIO_TEMPLATES)[number]["id"];
const templateIds = PORTFOLIO_TEMPLATES.map((t) => t.id) as [PortfolioTemplateId, ...PortfolioTemplateId[]];

export const PORTFOLIO_SECTIONS = ["about", "skills", "experience", "projects", "certifications", "achievements", "contact"] as const;
export type PortfolioSection = (typeof PORTFOLIO_SECTIONS)[number];

export const portfolioConfigSchema = z.object({
  tagline: z.string().trim().max(160).default(""),
  sections: z.partialRecord(z.enum(PORTFOLIO_SECTIONS), z.boolean()).default({}),
  showEmail: z.boolean().default(false),
  showPhone: z.boolean().default(false),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#2563eb"),
});
export type PortfolioConfig = z.infer<typeof portfolioConfigSchema>;

export function normalizePortfolioConfig(raw: unknown): PortfolioConfig {
  const parsed = portfolioConfigSchema.safeParse(raw ?? {});
  const cfg = parsed.success ? parsed.data : portfolioConfigSchema.parse({});
  for (const s of PORTFOLIO_SECTIONS) if (cfg.sections[s] === undefined) cfg.sections[s] = true;
  return cfg;
}

export const updatePortfolioSchema = z.object({
  slug: z.string().trim().toLowerCase().min(3, "At least 3 characters").max(40).regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/, "Use lowercase letters, numbers and hyphens").optional(),
  templateId: z.enum(templateIds).optional(),
  config: portfolioConfigSchema.partial().optional(),
});
export type UpdatePortfolioInput = z.infer<typeof updatePortfolioSchema>;

export const publishSchema = z.object({ published: z.boolean() });

export const RESERVED_SLUGS = new Set(["admin", "api", "login", "register", "dashboard", "profile", "settings", "p", "preview", "www", "support", "help"]);

export function slugify(s: string): string {
  // Strip combining marks with explicit escapes (literal marks in a regex class get mangled by bundlers).
  const base = Array.from(s.toLowerCase().normalize("NFKD")).filter((ch) => { const c = ch.charCodeAt(0); return c < 0x300 || c > 0x36f; }).join("");
  return base.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32) || "me";
}
