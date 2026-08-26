import type { TemplateId } from "./schemas";

/* Visual DNA of every template — pure data, browser-safe (no react-pdf imports).
   Consumed by the PDF renderer (server) and the gallery thumbnails (client) so the
   card preview always reflects what the PDF actually does.

   These are STRUCTURAL axes, not just styling: body layout (single vs sidebar columns),
   header composition, per-item layout, display order of sections, divider systems.
   Content never changes with the template; only presentation and display order do. */

export type FontPairing = "sans" | "serif" | "mono-head"; // mono-head: Courier headings over sans body
export type BodyLayout = "single" | "sidebar-left" | "sidebar-right" | "label-left"; // label-left: section names in a left gutter column
export type HeaderLayout = "stack" | "center" | "split" | "band"; // split: name left, contact block right
export type ContactLayout = "line" | "stack" | "strip"; // strip: full-width dark bar under the header
export type SectionStyle = "rule" | "thick-rule" | "double-rule" | "left-bar" | "plain" | "caps-only" | "boxed" | "underline";
export type ItemLayout = "row" | "date-left" | "company-first"; // row: title…date; date-left: date gutter column; company-first: employer above role
export type SkillStyle = "dots" | "comma" | "chips" | "lines" | "two-col"; // two-col: the classic two-column bullet list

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
  nameStyle: "plain" | "two-tone"; // two-tone: light first name, bold surname
  monogram: boolean;               // bordered initials badge beside the name (plain text — extracts as initials)
  topBar: boolean;                 // thin full-width accent bar at the very top of the page
  nameScale: number;              // multiplier on base font size
  nameTracking: number;           // letterSpacing in pt
  sectionStyle: SectionStyle;
  headingAlign: "left" | "center";
  sectionCase: "uppercase" | "normal";
  itemLayout: ItemLayout;
  datePlacement: "right" | "inline"; // used by "row" items; date-left/company-first manage dates themselves
  bulletChar: "•" | "–" | "-"; // only glyphs present in Times/Helvetica/Noto — exotic bullets render as wrong glyphs
  skillStyle: SkillStyle;
  subtitleItalic: boolean;
  /** Where the accent colour is allowed to appear. "none" renders near-black. */
  accentUse: "none" | "headings" | "full";
  /** Template's own accent, used until the user picks a custom colour. */
  defaultAccent?: string;
  sectionPriority: SectionPriority;
  dense: boolean;
}

const base: TemplateSpec = {
  font: "sans", layout: "single", header: "stack", headerAccentLine: false, headerRule: false, contact: "line",
  nameCase: "normal", nameStyle: "plain", monogram: false, topBar: false, nameScale: 2.1, nameTracking: 0,
  sectionStyle: "rule", headingAlign: "left", sectionCase: "uppercase", itemLayout: "row", datePlacement: "right",
  bulletChar: "•", skillStyle: "dots", subtitleItalic: false, accentUse: "none", sectionPriority: {}, dense: false,
};

const spec = (over: Partial<TemplateSpec>): TemplateSpec => ({ ...base, ...over });

export const TEMPLATE_SPECS = {
  // ── ATS ──────────────────────────────────────────────────────────────────
  // Baseline: stacked header, ruled sections, two-column bullet skills.
  "ats-professional": spec({ skillStyle: "two-col" }),
  // Centered serif letterhead, two-tone name, ruled uppercase sections.
  "ats-classic": spec({ font: "serif", header: "center", nameStyle: "two-tone" }),
  // Split header (name left, contact block right) + accent-ruled sections.
  "ats-modern": spec({ header: "split", contact: "stack", accentUse: "headings", defaultAccent: "#1d4ed8" }),
  // ── Minimal ──────────────────────────────────────────────────────────────
  // No dividers at all: tracked caps labels, whitespace does the structure.
  "ats-minimal": spec({ sectionStyle: "caps-only", skillStyle: "comma" }),
  // Section names live in a left gutter column; no rules anywhere.
  "minimalist": spec({ layout: "label-left", sectionStyle: "plain", sectionCase: "normal", datePlacement: "inline", accentUse: "headings", nameScale: 2.4, defaultAccent: "#0f766e" }),
  // ── Executive ────────────────────────────────────────────────────────────
  // Centered serif, tracked uppercase name over double-ruled sections.
  "ats-executive": spec({ font: "serif", header: "center", sectionStyle: "double-rule", nameCase: "uppercase", nameTracking: 1.2, nameScale: 1.9 }),
  // Dark charcoal banner with monogram; employer-first entries under heavy rules.
  "leadership": spec({ header: "band", monogram: true, nameCase: "uppercase", nameTracking: 1.5, sectionStyle: "thick-rule", itemLayout: "company-first", skillStyle: "lines", bulletChar: "–" }),
  // ── Professional / Corporate ─────────────────────────────────────────────
  // Dense serif split header with inline dates — maximum room for a long career.
  "experienced-professional": spec({ font: "serif", header: "split", contact: "stack", datePlacement: "inline", dense: true, nameScale: 1.8, skillStyle: "lines" }),
  // Formal serif: stacked contact lines, thick rules, two-column bullet skills.
  "corporate": spec({ font: "serif", contact: "stack", sectionStyle: "thick-rule", bulletChar: "–", skillStyle: "two-col" }),
  // Tinted name band with a dark full-width contact strip beneath, shaded heading bands.
  "modern-corporate": spec({ header: "band", contact: "strip", sectionStyle: "boxed", accentUse: "headings", skillStyle: "two-col", defaultAccent: "#1e40af" }),
  // Date gutter on the left of every entry — the classic banker's CV grid.
  "finance": spec({ font: "serif", itemLayout: "date-left", sectionStyle: "double-rule", bulletChar: "–", skillStyle: "lines" }),
  // Centered serif with centered headings, date-gutter entries, education first.
  "academic": spec({ font: "serif", header: "center", headingAlign: "center", sectionCase: "normal", itemLayout: "date-left", subtitleItalic: true, bulletChar: "–", skillStyle: "comma", sectionPriority: { summary: 0, education: 1, achievements: 2, certifications: 3 } }),
  // ── Tech ─────────────────────────────────────────────────────────────────
  // Top accent bar over a split header; accent-ruled headings with chip skills.
  "developer-tech": spec({ topBar: true, header: "split", contact: "stack", accentUse: "headings", skillStyle: "chips", defaultAccent: "#0f766e" }),
  // Two-column: skills/education/certifications sidebar left, career story right.
  "software-engineer": spec({ layout: "sidebar-left", sectionStyle: "left-bar", accentUse: "full", skillStyle: "chips", headerRule: true, defaultAccent: "#2563eb" }),
  // Monospace name over centered tracked headings, hyphen bullets.
  "tech-mono": spec({ font: "mono-head", header: "center", headingAlign: "center", sectionStyle: "double-rule", bulletChar: "-", skillStyle: "chips", nameScale: 1.8, nameTracking: 0.8 }),
  // ── Modern ───────────────────────────────────────────────────────────────
  // Tinted full-width header band; skills surface right after the summary.
  "startup": spec({ header: "band", datePlacement: "inline", skillStyle: "chips", accentUse: "full", sectionPriority: { summary: 0, skills: 1 }, defaultAccent: "#ea580c" }),
  // Two-column mirror: main story left, skills/extras sidebar right.
  "marketing": spec({ layout: "sidebar-right", sectionStyle: "left-bar", accentUse: "headings", skillStyle: "chips", headerAccentLine: true, defaultAccent: "#0e7490" }),
  // Top accent bar, centered header; education and projects displayed before experience.
  "fresh-graduate": spec({ header: "center", topBar: true, accentUse: "headings", sectionPriority: { summary: 0, education: 1, skills: 2, projects: 3, experience: 4 }, defaultAccent: "#16a34a" }),
  // ── Creative ─────────────────────────────────────────────────────────────
  // Monogram badge beside the name; section names in a left gutter column.
  "creative-professional": spec({ layout: "label-left", monogram: true, headerRule: true, sectionStyle: "plain", sectionCase: "normal", accentUse: "full", skillStyle: "chips", defaultAccent: "#7c3aed" }),
  // Banded header with monogram and two-tone uppercase name, boxed headings.
  "creative-bold": spec({ header: "band", monogram: true, nameCase: "uppercase", nameStyle: "two-tone", nameTracking: 2, sectionStyle: "boxed", accentUse: "full", skillStyle: "chips", defaultAccent: "#dc2626" }),
} as const satisfies Record<TemplateId, TemplateSpec>;

/** Sidebar section types for two-column layouts (compact, list-like content). */
export const SIDEBAR_TYPES = new Set(["skills", "languages", "certifications", "education", "achievements"]);
