import React from "react";
import { existsSync } from "node:fs";
import path from "node:path";
import { Document, Page, Text, View, Link, Font, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import type { ResumeData } from "./build";
import type { ResumeConfig, TemplateId } from "./schemas";

/* One document component, three visual templates. Text-based output = ATS readable.
   Fonts: Noto Sans (Latin, Greek, Cyrillic + wide symbol coverage) when public/fonts is present,
   falling back to built-in Helvetica. Classic keeps Times for its serif look. */

const FONT_DIR = path.join(process.cwd(), "public", "fonts");
const hasNoto = existsSync(path.join(FONT_DIR, "NotoSans-Regular.ttf")) && existsSync(path.join(FONT_DIR, "NotoSans-Bold.ttf"));
if (hasNoto) {
  Font.register({ family: "Noto Sans", fonts: [{ src: path.join(FONT_DIR, "NotoSans-Regular.ttf") }, { src: path.join(FONT_DIR, "NotoSans-Bold.ttf"), fontWeight: "bold" }] });
  Font.registerHyphenationCallback((w) => [w]); // no hyphenation: cleaner for ATS parsers
}
const SANS = hasNoto ? "Noto Sans" : "Helvetica";
const SANS_BOLD = hasNoto ? "Noto Sans" : "Helvetica-Bold";

type Theme = { font: string; bold: string; boldWeight?: "bold"; accent: string; base: number; headerAlign: "left" | "center"; rule: boolean; sectionCase: "uppercase" | "normal" | "underline"; margin: number; gap: number };

// Per-template defaults; the resume's config can override font/size/spacing/margins/heading/accent.
function theme(template: TemplateId, config: ResumeConfig): Theme {
  const base = (config.fontSize === "small" ? 9.5 : config.fontSize === "large" ? 11 : 10.25);
  const serif = config.fontFamily === "serif" || template === "ats-classic" || template === "ats-executive" || template === "professional-classic";
  const font = serif ? "Times-Roman" : SANS;
  const bold = serif ? "Times-Bold" : SANS_BOLD;
  const boldWeight = serif ? undefined : hasNoto ? ("bold" as const) : undefined;
  const decorated = template === "ats-modern" || template === "modern-tech" || template === "creative-professional";
  const accent = decorated ? config.accent : "#111111";
  const headerAlign = template === "ats-classic" || template === "ats-executive" ? "center" : "left";
  const sectionCase = config.headingStyle;
  const rule = sectionCase !== "underline" && template !== "ats-minimal";
  const margin = config.margins === "narrow" ? 34 : config.margins === "wide" ? 56 : 44;
  const gap = config.spacing === "compact" ? 8 : config.spacing === "relaxed" ? 16 : 12;
  return { font, bold, boldWeight, accent, base, headerAlign, rule, sectionCase, margin, gap };
}

/** "https://www.github.com/x/y" -> "github.com" (glyph-safe link label). */
function hostOf(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return "link"; }
}

function styles(t: Theme) {
  return StyleSheet.create({
    page: { fontFamily: t.font, fontSize: t.base, lineHeight: 1.35, color: "#1a1a1a", paddingTop: t.margin - 4, paddingBottom: t.margin, paddingHorizontal: t.margin },
    name: { fontFamily: t.bold, fontWeight: t.boldWeight, fontSize: t.base * 2.1, lineHeight: 1.2, marginBottom: 2, color: t.accent, textAlign: t.headerAlign },
    headline: { fontSize: t.base * 1.1, marginTop: 2, textAlign: t.headerAlign, color: "#333" },
    contact: { marginTop: 4, textAlign: t.headerAlign, color: "#444", fontSize: t.base * 0.92 },
    section: { marginTop: t.gap },
    sectionTitle: { fontFamily: t.bold, fontWeight: t.boldWeight, fontSize: t.base * 1.15, color: t.accent, textTransform: t.sectionCase === "uppercase" ? "uppercase" : "none", letterSpacing: t.sectionCase === "uppercase" ? 0.8 : 0, paddingBottom: 2, marginBottom: 5, borderBottomWidth: t.rule ? 0.8 : 0, borderBottomColor: t.accent, textDecoration: t.sectionCase === "underline" ? "underline" : "none" },
    item: { marginBottom: 6 },
    row: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
    itemTitle: { fontFamily: t.bold, fontWeight: t.boldWeight, flexShrink: 1, paddingRight: 8 },
    date: { color: "#555", fontSize: t.base * 0.9, flexShrink: 0 },
    subtitle: { color: "#444", fontSize: t.base * 0.95 },
    desc: { marginTop: 1.5 },
    bullet: { flexDirection: "row", marginTop: 1 },
    bulletDot: { width: 9 },
    bulletText: { flex: 1 },
    tags: { marginTop: 2, color: "#555", fontSize: t.base * 0.9 },
    skillsWrap: { flexDirection: "row", flexWrap: "wrap" },
    skill: { marginRight: 6, marginBottom: 3 },
    link: { color: t.accent, textDecoration: "none" },
    footer: { position: "absolute", bottom: 20, left: t.margin, right: t.margin, fontSize: 8, color: "#888", textAlign: "right" },
  });
}

export function ResumeDocument({ data, templateId }: { data: ResumeData; templateId: TemplateId }) {
  const t = theme(templateId, data.config);
  const s = styles(t);
  const contactLine = [...data.contact, ...data.links.map((l) => l.url.replace(/^https?:\/\/(www\.)?/, ""))];

  return (
    <Document title={`${data.name || "Resume"}`} author={data.name} producer="CareerOS">
      <Page size={data.config.pageSize === "letter" ? "LETTER" : "A4"} style={s.page} wrap>
        <View>
          <Text style={s.name}>{data.name || "Your Name"}</Text>
          {data.headline ? <Text style={s.headline}>{data.headline}</Text> : null}
          {contactLine.length ? <Text style={s.contact}>{contactLine.join("  ·  ")}</Text> : null}
        </View>

        {data.sections.map((sec) => (
          <View key={sec.key} style={s.section}>
            <Text style={s.sectionTitle} minPresenceAhead={40}>{sec.title}</Text>
            {sec.summaryText ? <Text>{sec.summaryText}</Text> : null}

            {sec.inline ? (
              <View style={s.skillsWrap}>
                {sec.items.map((i, idx) => <Text key={i.id} style={s.skill}>{i.title}{idx < sec.items.length - 1 ? "  ·" : ""}</Text>)}
              </View>
            ) : (
              sec.items.map((i) => (
                <View key={i.id} style={s.item} wrap={false} minPresenceAhead={30}>
                  <View style={s.row}>
                    <Text style={s.itemTitle}>{i.title}{i.url ? <Link src={i.url} style={s.link}>  ({hostOf(i.url)})</Link> : null}</Text>
                    {i.dateRange ? <Text style={s.date}>{i.dateRange}</Text> : null}
                  </View>
                  {i.subtitle ? <Text style={s.subtitle}>{i.subtitle}</Text> : null}
                  {i.description ? <Text style={s.desc}>{i.description}</Text> : null}
                  {i.bullets.map((b, k) => (
                    <View key={k} style={s.bullet}><Text style={s.bulletDot}>•</Text><Text style={s.bulletText}>{b}</Text></View>
                  ))}
                  {i.tags.length ? <Text style={s.tags}>{i.tags.join(", ")}</Text> : null}
                </View>
              ))
            )}
          </View>
        ))}

        <Text style={s.footer} render={({ pageNumber, totalPages }) => (totalPages > 1 ? `${data.name} · Page ${pageNumber} of ${totalPages}` : "")} fixed />
      </Page>
    </Document>
  );
}

export async function renderResumePdf(data: ResumeData, templateId: TemplateId): Promise<Buffer> {
  return renderToBuffer(<ResumeDocument data={data} templateId={templateId} />);
}
