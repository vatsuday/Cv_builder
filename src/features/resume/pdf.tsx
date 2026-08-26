import React from "react";
import { existsSync } from "node:fs";
import path from "node:path";
import { Document, Page, Text, View, Link, Font, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import type { RenderItem, RenderSection, ResumeData } from "./build";
import { resolveTemplateId, type ResumeConfig, type TemplateId } from "./schemas";
import { SIDEBAR_TYPES, TEMPLATE_SPECS, type TemplateSpec } from "./template-specs";

/* One document component; every template is a TemplateSpec (template-specs.ts) driving
   genuinely different STRUCTURES: single vs sidebar column layouts, four header
   compositions, three per-item layouts, section display order, divider systems.

   ATS safety rules that hold for every template:
   - text only — no images, no tables; flex columns keep each section whole, so
     extraction stays linear (sidebar sections extract as a contiguous block)
   - standard headings come from the user's content, never invented
   - dates/companies/titles always plain extractable text.
   Fonts: Noto Sans when public/fonts is present, else Helvetica; serif = Times;
   mono headings = Courier. */

const FONT_DIR = path.join(process.cwd(), "public", "fonts");
const hasNoto = existsSync(path.join(FONT_DIR, "NotoSans-Regular.ttf")) && existsSync(path.join(FONT_DIR, "NotoSans-Bold.ttf"));
if (hasNoto) {
  Font.register({ family: "Noto Sans", fonts: [{ src: path.join(FONT_DIR, "NotoSans-Regular.ttf") }, { src: path.join(FONT_DIR, "NotoSans-Bold.ttf"), fontWeight: "bold" }] });
  Font.registerHyphenationCallback((w) => [w]); // no hyphenation: cleaner for ATS parsers
}
const SANS = hasNoto ? "Noto Sans" : "Helvetica";
const SANS_BOLD = hasNoto ? "Noto Sans" : "Helvetica-Bold";

type Theme = Omit<TemplateSpec, "font"> & {
  font: string; bold: string; headFont: string; boldWeight?: "bold";
  italicFont: string; accent: string; base: number; margin: number; gap: number;
};

/** Resolve a template spec + user config into concrete fonts, sizes and colours. */
function theme(template: TemplateId, config: ResumeConfig): Theme {
  const spec = TEMPLATE_SPECS[resolveTemplateId(template)];
  const base = (config.fontSize === "small" ? 9.5 : config.fontSize === "large" ? 11 : 10.25) - (spec.dense ? 0.35 : 0);
  const serif = spec.font === "serif" || config.fontFamily === "serif";
  const font = serif ? "Times-Roman" : SANS;
  const bold = serif ? "Times-Bold" : SANS_BOLD;
  const boldWeight = serif ? undefined : hasNoto ? ("bold" as const) : undefined;
  const headFont = spec.font === "mono-head" ? "Courier-Bold" : bold;
  const italicFont = serif ? "Times-Italic" : "Helvetica-Oblique";
  // The user's custom accent wins; until they change it from the config default,
  // each template shows its own signature colour.
  const CONFIG_DEFAULT_ACCENT = "#2563eb";
  const chosen = config.accent.toLowerCase() !== CONFIG_DEFAULT_ACCENT ? config.accent : (spec.defaultAccent ?? CONFIG_DEFAULT_ACCENT);
  const accent = spec.accentUse === "none" ? "#111111" : chosen;
  const margin = config.margins === "narrow" ? 34 : config.margins === "wide" ? 56 : spec.dense ? 38 : 44;
  const gap = (config.spacing === "compact" ? 8 : config.spacing === "relaxed" ? 16 : 12) - (spec.dense ? 2 : 0);
  return { ...spec, font, bold, headFont, boldWeight, italicFont, accent, base, margin, gap };
}

/** "https://www.github.com/x/y" -> "github.com" (glyph-safe link label). */
function hostOf(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return "link"; }
}

function styles(t: Theme, headingStyle: ResumeConfig["headingStyle"]) {
  const upper = t.sectionCase === "uppercase" && headingStyle !== "normal";
  const underline = headingStyle === "underline" || t.sectionStyle === "underline";
  const ruled = !underline && (t.sectionStyle === "rule" || t.sectionStyle === "thick-rule" || t.sectionStyle === "double-rule");
  const band = t.header === "band";
  // Full-bleed elements (band header, contact strip, top bar) need the page padding moved inward.
  const bleed = band || t.contact === "strip" || t.topBar;
  const headingColor = t.accentUse === "none" ? "#111111" : t.accent;
  const capsOnly = t.sectionStyle === "caps-only";
  return StyleSheet.create({
    page: { fontFamily: t.font, fontSize: t.base, lineHeight: 1.35, color: "#1a1a1a", paddingTop: bleed ? 0 : t.margin - 4, paddingBottom: t.margin, paddingHorizontal: bleed ? 0 : t.margin },
    topBar: { height: 7, backgroundColor: t.accent },
    header: band
      ? { backgroundColor: t.accent, color: "#ffffff", paddingTop: t.margin - 4, paddingBottom: 14, paddingHorizontal: t.margin, marginBottom: 2 }
      : { paddingBottom: t.headerRule ? 8 : 0, borderBottomWidth: t.headerRule ? 0.8 : 0, borderBottomColor: "#999", ...(bleed ? { paddingTop: t.margin - 12, paddingHorizontal: t.margin } : {}) },
    contactStrip: { backgroundColor: "#2f3337", color: "#f2f4f7", paddingVertical: 6, paddingHorizontal: t.margin, fontSize: t.base * 0.92, textAlign: t.header === "center" ? "center" : "left", marginBottom: 4 },
    splitRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 12 },
    nameRow: { flexDirection: "row", alignItems: "center", gap: 10, justifyContent: t.header === "center" ? "center" : "flex-start" },
    monogram: { borderWidth: 1.2, borderColor: band ? "#ffffff" : t.accentUse === "none" ? "#333333" : t.accent, paddingHorizontal: 7, paddingVertical: 5, fontFamily: t.headFont, fontWeight: t.boldWeight, fontSize: t.base * 1.3, color: band ? "#ffffff" : t.accentUse === "none" ? "#333333" : t.accent, letterSpacing: 1 },
    nameLight: { fontFamily: t.font, color: band ? "#e8edf5" : "#555555" },
    body: bleed ? { paddingHorizontal: t.margin } : {},
    labelRow: { flexDirection: "row", gap: 14 },
    labelCol: { width: "20%" },
    labelText: { fontFamily: t.headFont, fontWeight: t.boldWeight, fontSize: t.base * 0.95, color: headingColor, textTransform: t.sectionCase === "uppercase" ? "uppercase" : "none", letterSpacing: 0.6 },
    columns: { flexDirection: "row", gap: 18 },
    sidebar: { width: "31%" },
    main: { flex: 1 },
    name: { fontFamily: t.headFont, fontWeight: t.boldWeight, fontSize: t.base * t.nameScale, lineHeight: 1.2, marginBottom: 2, letterSpacing: t.nameTracking, textTransform: t.nameCase === "uppercase" ? "uppercase" : "none", color: band ? "#ffffff" : t.accentUse !== "none" ? t.accent : "#111111", textAlign: t.header === "center" ? "center" : "left" },
    accentLine: { height: 2.5, backgroundColor: t.accent, width: t.header === "center" ? 64 : 44, marginTop: 5, marginBottom: 2, alignSelf: t.header === "center" ? "center" : "flex-start" },
    headline: { fontSize: t.base * 1.1, marginTop: 2, textAlign: t.header === "center" ? "center" : "left", color: band ? "#f3f4f6" : "#333" },
    contactLine: { marginTop: 4, textAlign: t.header === "center" ? "center" : "left", color: band ? "#e5e7eb" : "#444", fontSize: t.base * 0.92 },
    contactStackItem: { color: band ? "#e5e7eb" : "#444", fontSize: t.base * 0.92, marginTop: 1.5, textAlign: t.header === "split" ? "right" : "left" },
    section: { marginTop: t.gap },
    sectionTitle: {
      fontFamily: t.headFont, fontWeight: t.boldWeight,
      textAlign: t.headingAlign,
      fontSize: t.base * (capsOnly ? 0.95 : t.sectionStyle === "plain" ? 1.2 : 1.15),
      color: capsOnly ? "#555555" : headingColor,
      // Tracking stays <=0.8: wider letterSpacing makes some PDF parsers insert spaces
      // between glyphs, which breaks section headings for ATS keyword matching.
      textTransform: upper || capsOnly ? "uppercase" : "none", letterSpacing: capsOnly || upper ? 0.8 : 0.2,
      paddingBottom: ruled ? 2 : t.sectionStyle === "boxed" ? 3 : 1, marginBottom: t.sectionStyle === "double-rule" ? 0 : 5,
      borderBottomWidth: ruled ? (t.sectionStyle === "thick-rule" ? 1.6 : t.sectionStyle === "double-rule" ? 0.6 : 0.8) : 0,
      borderBottomColor: t.sectionStyle === "thick-rule" ? "#222222" : t.accentUse === "none" ? "#444444" : t.accent,
      textDecoration: underline ? "underline" : "none",
      ...(t.sectionStyle === "boxed" ? { backgroundColor: "#f1f3f6", paddingTop: 3, paddingLeft: 6, paddingRight: 6 } : {}),
      ...(t.sectionStyle === "left-bar" ? { borderLeftWidth: 3, borderLeftColor: t.accent, paddingLeft: 6 } : {}),
    },
    doubleRule: { height: 0.6, backgroundColor: t.accentUse === "none" ? "#444444" : t.accent, marginTop: 1.4, marginBottom: 5 },
    item: { marginBottom: t.dense ? 4.5 : 6 },
    row: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
    dateLeftRow: { flexDirection: "row", gap: 10 },
    dateCol: { width: 64, color: "#555", fontSize: t.base * 0.88, paddingTop: 1 },
    itemTitle: { fontFamily: t.bold, fontWeight: t.boldWeight, flexShrink: 1, paddingRight: 8 },
    companyLead: { fontFamily: t.bold, fontWeight: t.boldWeight, fontSize: t.base * 1.02 },
    roleUnderCompany: { fontFamily: t.subtitleItalic ? t.italicFont : t.font, color: "#333" },
    dateInline: { color: "#555", fontSize: t.base * 0.9 },
    date: { color: "#555", fontSize: t.base * 0.9, flexShrink: 0 },
    subtitle: { color: "#444", fontSize: t.base * 0.95, fontFamily: t.subtitleItalic ? t.italicFont : t.font },
    desc: { marginTop: 1.5 },
    bullet: { flexDirection: "row", marginTop: 1 },
    bulletDot: { width: 9 },
    bulletText: { flex: 1 },
    tags: { marginTop: 2, color: "#555", fontSize: t.base * 0.9 },
    skillsWrap: { flexDirection: "row", flexWrap: "wrap" },
    skill: { marginRight: 6, marginBottom: 3 },
    chip: { marginRight: 4, marginBottom: 4, paddingHorizontal: 6, paddingVertical: 1.5, borderWidth: 0.8, borderColor: t.accentUse === "none" ? "#999999" : t.accent, borderRadius: 3, fontSize: t.base * 0.92 },
    skillLine: { marginTop: 1 },
    link: { color: t.accentUse === "none" ? "#1a1a1a" : t.accent, textDecoration: "none" },
    footer: { position: "absolute", bottom: 20, left: t.margin, right: t.margin, fontSize: 8, color: "#888", textAlign: "right" },
  });
}

type S = ReturnType<typeof styles>;

/** Display order: template hints first, then the user's own order. Content untouched. */
function orderSections(sections: RenderSection[], t: Theme): RenderSection[] {
  return sections
    .map((sec, idx) => ({ sec, rank: t.sectionPriority[sec.key] ?? 100 + idx }))
    .sort((a, b) => a.rank - b.rank)
    .map((x) => x.sec);
}

function Skills({ t, s, items }: { t: Theme; s: S; items: { id: string; title: string }[] }) {
  if (t.skillStyle === "two-col") {
    // The classic two-column bullet list; each column is a linear stack, so extraction stays in order.
    const mid = Math.ceil(items.length / 2);
    const col = (chunk: { id: string; title: string }[]) => (
      <View style={{ flex: 1 }}>
        {chunk.map((i) => (
          <View key={i.id} style={s.bullet}><Text style={s.bulletDot}>{t.bulletChar}</Text><Text style={s.bulletText}>{i.title}</Text></View>
        ))}
      </View>
    );
    return <View style={{ flexDirection: "row", gap: 16 }}>{col(items.slice(0, mid))}{col(items.slice(mid))}</View>;
  }
  if (t.skillStyle === "comma") return <Text>{items.map((i) => i.title).join(", ")}</Text>;
  if (t.skillStyle === "chips") return <View style={s.skillsWrap}>{items.map((i) => <Text key={i.id} style={s.chip}>{i.title}</Text>)}</View>;
  if (t.skillStyle === "lines") {
    // Grouped rows of ~6 keep long lists scannable without any table structure.
    const rows: string[][] = [];
    for (let k = 0; k < items.length; k += 6) rows.push(items.slice(k, k + 6).map((i) => i.title));
    return <View>{rows.map((r, k) => <Text key={k} style={s.skillLine}>{r.join("  ·  ")}</Text>)}</View>;
  }
  return <View style={s.skillsWrap}>{items.map((i, idx) => <Text key={i.id} style={s.skill}>{i.title}{idx < items.length - 1 ? "  ·" : ""}</Text>)}</View>;
}

function Item({ i, t, s, compact }: { i: RenderItem; t: Theme; s: S; compact?: boolean }) {
  const titleLink = i.url ? <Link src={i.url} style={s.link}>  ({hostOf(i.url)})</Link> : null;
  const bullets = i.bullets.map((b, k) => (
    <View key={k} style={s.bullet}><Text style={s.bulletDot}>{t.bulletChar}</Text><Text style={s.bulletText}>{b}</Text></View>
  ));
  const tail = (
    <>
      {i.description ? <Text style={s.desc}>{i.description}</Text> : null}
      {bullets}
      {i.tags.length ? <Text style={s.tags}>{i.tags.join(", ")}</Text> : null}
    </>
  );

  // Sidebar entries stay compact: stacked lines, no grids.
  if (compact) {
    return (
      <View style={s.item} wrap={false}>
        <Text style={s.itemTitle}>{i.title}{titleLink}</Text>
        {i.subtitle ? <Text style={s.subtitle}>{i.subtitle}</Text> : null}
        {i.dateRange ? <Text style={s.dateInline}>{i.dateRange}</Text> : null}
        {tail}
      </View>
    );
  }

  if (t.itemLayout === "date-left") {
    return (
      <View style={[s.item, s.dateLeftRow]} wrap={false} minPresenceAhead={30}>
        <Text style={s.dateCol}>{i.dateRange || " "}</Text>
        <View style={{ flex: 1 }}>
          <Text style={s.itemTitle}>{i.title}{titleLink}</Text>
          {i.subtitle ? <Text style={s.subtitle}>{i.subtitle}</Text> : null}
          {tail}
        </View>
      </View>
    );
  }

  if (t.itemLayout === "company-first" && i.subtitle) {
    return (
      <View style={s.item} wrap={false} minPresenceAhead={30}>
        <View style={s.row}>
          <Text style={s.companyLead}>{i.subtitle}</Text>
          {i.dateRange ? <Text style={s.date}>{i.dateRange}</Text> : null}
        </View>
        <Text style={s.roleUnderCompany}>{i.title}{titleLink}</Text>
        {tail}
      </View>
    );
  }

  return (
    <View style={s.item} wrap={false} minPresenceAhead={30}>
      <View style={s.row}>
        <Text style={s.itemTitle}>
          {i.title}
          {titleLink}
          {t.datePlacement === "inline" && i.dateRange ? <Text style={s.dateInline}>   —  {i.dateRange}</Text> : null}
        </Text>
        {t.datePlacement === "right" && i.dateRange ? <Text style={s.date}>{i.dateRange}</Text> : null}
      </View>
      {i.subtitle ? <Text style={s.subtitle}>{i.subtitle}</Text> : null}
      {tail}
    </View>
  );
}

function Section({ sec, t, s, compact }: { sec: RenderSection; t: Theme; s: S; compact?: boolean }) {
  const content = (
    <>
      {sec.summaryText ? <Text>{sec.summaryText}</Text> : null}
      {sec.inline
        ? <Skills t={t} s={s} items={sec.items} />
        : sec.items.map((i) => <Item key={i.id} i={i} t={t} s={s} compact={compact} />)}
    </>
  );

  // label-left: section name in a narrow gutter column, content beside it.
  if (t.layout === "label-left") {
    return (
      <View style={[s.section, s.labelRow]}>
        <View style={s.labelCol}><Text style={s.labelText} minPresenceAhead={40}>{sec.title}</Text></View>
        <View style={{ flex: 1 }}>{content}</View>
      </View>
    );
  }

  return (
    <View style={s.section}>
      <Text style={s.sectionTitle} minPresenceAhead={40}>{sec.title}</Text>
      {t.sectionStyle === "double-rule" ? <View style={s.doubleRule} /> : null}
      {content}
    </View>
  );
}

function Header({ data, t, s }: { data: ResumeData; t: Theme; s: S }) {
  const contactBits = [...data.contact, ...data.links.map((l) => l.url.replace(/^https?:\/\/(www\.)?/, ""))];
  const inHeaderContact = t.contact === "strip"
    ? null // rendered as its own full-width strip below the header
    : t.contact === "stack"
      ? <View>{contactBits.map((c, k) => <Text key={k} style={s.contactStackItem}>{c}</Text>)}</View>
      : contactBits.length ? <Text style={s.contactLine}>{contactBits.join("  ·  ")}</Text> : null;

  const name = data.name || "Your Name";
  const words = name.trim().split(/\s+/);
  // two-tone: everything before the surname rendered light, surname bold.
  const nameText = t.nameStyle === "two-tone" && words.length > 1
    ? <Text style={s.name}><Text style={s.nameLight}>{words.slice(0, -1).join(" ")} </Text>{words[words.length - 1]}</Text>
    : <Text style={s.name}>{name}</Text>;
  const initials = words.slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");

  const nameBlock = (
    <View style={{ flexShrink: 1 }}>
      {t.monogram && initials
        ? <View style={s.nameRow}><Text style={s.monogram}>{initials}</Text><View style={{ flexShrink: 1 }}>{nameText}</View></View>
        : nameText}
      {t.headerAccentLine ? <View style={s.accentLine} /> : null}
      {data.headline ? <Text style={s.headline}>{data.headline}</Text> : null}
    </View>
  );

  const strip = t.contact === "strip" && contactBits.length
    ? <Text style={s.contactStrip}>{contactBits.join("    ")}</Text>
    : null;

  if (t.header === "split") {
    return <><View style={s.header}><View style={s.splitRow}>{nameBlock}{inHeaderContact}</View></View>{strip}</>;
  }
  return <><View style={s.header}>{nameBlock}{inHeaderContact}</View>{strip}</>;
}

export function ResumeDocument({ data, templateId }: { data: ResumeData; templateId: TemplateId }) {
  const t = theme(templateId, data.config);
  const s = styles(t, data.config.headingStyle);
  const ordered = orderSections(data.sections, t);
  const twoCol = t.layout === "sidebar-left" || t.layout === "sidebar-right";
  const sidebarSecs = twoCol ? ordered.filter((x) => SIDEBAR_TYPES.has(x.key)) : [];
  const mainSecs = twoCol ? ordered.filter((x) => !SIDEBAR_TYPES.has(x.key)) : ordered;
  // A sidebar with nothing in it collapses back to single column.
  const renderTwoCol = twoCol && sidebarSecs.length > 0;

  const sidebar = <View style={s.sidebar}>{sidebarSecs.map((sec) => <Section key={sec.key + sec.title} sec={sec} t={t} s={s} compact />)}</View>;
  const main = <View style={renderTwoCol ? s.main : undefined}>{mainSecs.map((sec) => <Section key={sec.key + sec.title} sec={sec} t={t} s={s} />)}</View>;

  return (
    <Document title={`${data.name || "Resume"}`} author={data.name} producer="CareerOS">
      <Page size={data.config.pageSize === "letter" ? "LETTER" : "A4"} style={s.page} wrap>
        {t.topBar ? <View style={s.topBar} /> : null}
        <Header data={data} t={t} s={s} />
        <View style={s.body}>
          {renderTwoCol
            ? <View style={s.columns}>{t.layout === "sidebar-left" ? <>{sidebar}{main}</> : <>{main}{sidebar}</>}</View>
            : main}
        </View>
        <Text style={s.footer} render={({ pageNumber, totalPages }) => (totalPages > 1 ? `${data.name} · Page ${pageNumber} of ${totalPages}` : "")} fixed />
      </Page>
    </Document>
  );
}

export async function renderResumePdf(data: ResumeData, templateId: TemplateId): Promise<Buffer> {
  return renderToBuffer(<ResumeDocument data={data} templateId={templateId} />);
}
