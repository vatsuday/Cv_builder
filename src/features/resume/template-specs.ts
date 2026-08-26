import type { TemplateId } from "./schemas";

/* Visual DNA of every template — pure data, browser-safe (no react-pdf imports).
   Consumed by the PDF renderer (server) and the gallery thumbnails (client) so the
   card preview always reflects what the PDF actually does.

   These are STRUCTURAL axes, not just styling: body layout (single vs sidebar columns),
   header composition, per-item layout, display order of sections, divider systems.
   Content never changes with the template; only presentation and display order do. */

export type FontPairing = "sans" | "serif" | "mono-head"; // mono-head: Courier headings over sans body
export type BodyLayout = "single" | "sidebar-left" | "sidebar-right";
export type HeaderLayout = "stack" | "center" | "split" | "band"; // split: name left, contact block right
export type ContactLayout = "line" | "stack"; // one dot-separated line vs one detail per line
export type SectionStyle = "rule" | "thick-rule" | "double-rule" | "left-bar" | "plain" | "caps-only" | "boxed" | "underline";
export type ItemLayout = "row" | "date-left" | "company-first"; // row: title…date; date-left: date gutter column; company-first: employer above role
export type SkillStyle = "dots" | "comma" | "chips" | "lines";

/** Render-order hints per section type; lower = earlier. Unlisted types keep the
    user's own order (base 100 + content index). Display-only — content untouched. */
export type SectionPriority = Partial<Record<"summary" | "experience" | "education" | "projects" | "skills" | "certifications" | "achievements" | "languages" | "custom", number>>;

export interface TemplateSpec {
  font: FontPairing;
  layout: BodyLayout;
  header: HeaderLayout;
  headerAccentLine: boolean;      // short accent stroke under the name
  headerRule: boolean;            // full-width hairline under the whole header
  contact: ContactLayout;
  nameCase: "normal" | "uppercase";
  nameScale: number;              // multiplier on base font size
  nameTracking: number;           // letterSpacing in pt
  sectionStyle: SectionStyle;
  sectionCase: "uppercase" | "normal";
  itemLayout: ItemLayout;
  datePlacement: "right" | "inline"; // used by "row" items; date-left/company-first manage dates themselves
  bulletChar: "•" | "–" | "▪" | "-";
  skillStyle: SkillStyle;
  subtitleItalic: boolean;
  /** Where the accent colour is allowed to appear. "none" renders near-black. */
  accentUse: "none" | "headings" | "full";
  sectionPriority: SectionPriority;
  dense: boolean;
}

const base: TemplateSpec = {
  font: "sans", layout: "single", header: "stack", headerAccentLine: false, headerRule: false, contact: "line",
  nameCase: "normal", nameScale: 2.1, nameTracking: 0,
  sectionStyle: "rule", sectionCase: "uppercase", itemLayout: "row", datePlacement: "right",
  bulletChar: "•", skillStyle: "dots", subtitleItalic: false, accentUse: "none", sectionPriority: {}, dense: false,
};

const spec = (over: Partial<TemplateSpec>): TemplateSpec => ({ ...base, ...over });

export const TEMPLATE_SPECS = {
  // ── ATS ──────────────────────────────────────────────────────────────────
  // Baseline: stacked header, ruled sections, dates right.
  "ats-professional": spec({}),
  // Centered serif letterhead over ruled uppercase sections.
  "ats-classic": spec({ font: "serif", header: "center" }),
  // Split header (name left, contact block right) + accent-ruled sections.
  "ats-modern": spec({ header: "split", contact: "stack", accentUse: "headings" }),
  // ── Minimal ──────────────────────────────────────────────────────────────
  // No dividers at all: tracked caps labels, whitespace does the structure.
  "ats-minimal": spec({ sectionStyle: "caps-only", skillStyle: "comma" }),
  // Sentence-case headings, no rules, accent stroke, dates inline after titles.
  "minimalist": spec({ sectionStyle: "plain", sectionCase: "normal", headerAccentLine: true, datePlacement: "inline", contact: "stack", accentUse: "headings", nameScale: 2.4 }),
  // ── Executive ────────────────────────────────────────────────────────────
  // Centered serif with double-ruled sections.
  "ats-executive": spec({ font: "serif", header: "center", sectionStyle: "double-rule" }),
  // Split header, heavy rules, employer-first entries, grouped skill rows.
  "leadership": spec({ header: "split", contact: "stack", nameCase: "uppercase", nameTracking: 1.5, sectionStyle: "thick-rule", itemLayout: "company-first", skillStyle: "lines", bulletChar: "▪" }),
  // ── Professional / Corporate ─────────────────────────────────────────────
  // Dense serif with inline dates — maximum room for a long career.
  "experienced-professional": spec({ font: "serif", datePlacement: "inline", dense: true, nameScale: 1.8, skillStyle: "lines" }),
  // Formal serif: stacked contact lines, thick rules, en-dash bullets.
  "corporate": spec({ font: "serif", contact: "stack", sectionStyle: "thick-rule", bulletChar: "–", skillStyle: "lines" }),
  // Split header with shaded heading bands.
  "modern-corporate": spec({ header: "split", contact: "stack", sectionStyle: "boxed", accentUse: "headings", skillStyle: "comma" }),
  // Date gutter on the left of every entry — the classic banker's CV grid.
  "finance": spec({ font: "serif", itemLayout: "date-left", sectionStyle: "double-rule", bulletChar: "–", skillStyle: "lines" }),
  // Centered serif, date-gutter entries, education displayed first.
  "academic": spec({ font: "serif", header: "center", sectionCase: "normal", itemLayout: "date-left", subtitleItalic: true, bulletChar: "–", skillStyle: "comma", sectionPriority: { summary: 0, education: 1, achievements: 2, certifications: 3 } }),
  // ── Tech ─────────────────────────────────────────────────────────────────
  // Accent-ruled headings with chip skills.
  "developer-tech": spec({ accentUse: "headings", skillStyle: "chips" }),
  // Two-column: skills/education/certifications sidebar left, career story right.
  "software-engineer": spec({ layout: "sidebar-left", sectionStyle: "left-bar", accentUse: "full", skillStyle: "chips", headerRule: true }),
  // Monospace headings, hyphen bullets, no decoration.
  "tech-mono": spec({ font: "mono-head", sectionStyle: "plain", bulletChar: "-", skillStyle: "chips", nameScale: 1.8 }),
  // ── Modern ───────────────────────────────────────────────────────────────
  // Tinted full-width header band; skills surface right after the summary.
  "startup": spec({ header: "band", datePlacement: "inline", skillStyle: "chips", accentUse: "full", sectionPriority: { summary: 0, skills: 1 } }),
  // Two-column mirror: main story left, skills/extras sidebar right.
  "marketing": spec({ layout: "sidebar-right", sectionStyle: "left-bar", accentUse: "headings", skillStyle: "chips", headerAccentLine: true }),
  // Centered, education and projects displayed before experience.
  "fresh-graduate": spec({ header: "center", accentUse: "headings", sectionPriority: { summary: 0, education: 1, skills: 2, projects: 3, experience: 4 } }),
  // ── Creative ─────────────────────────────────────────────────────────────
  "creative-professional": spec({ headerAccentLine: true, sectionStyle: "left-bar", accentUse: "full", skillStyle: "chips" }),
  "creative-bold": spec({ header: "band", nameCase: "uppercase", nameTracking: 2, sectionStyle: "boxed", accentUse: "full", skillStyle: "chips" }),
} as const satisfies Record<TemplateId, TemplateSpec>;

/** Sidebar section types for two-column layouts (compact, list-like content). */
export const SIDEBAR_TYPES = new Set(["skills", "languages", "certifications", "education", "achievements"]);
