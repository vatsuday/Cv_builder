import React from "react";
import { existsSync } from "node:fs";
import path from "node:path";
import { Document, Page, Text, View, Link, Font, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import type { ResumeData } from "./build";
import type { TemplateId } from "./schemas";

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

type Theme = { font: string; bold: string; boldWeight?: "bold"; accent: string; base: number; headerAlign: "left" | "center"; rule: boolean; sectionCase: "upper" | "none" };

function theme(template: TemplateId, accent: string, size: "small" | "normal" | "large"): Theme {
  const base = size === "small" ? 9.5 : size === "large" ? 11 : 10.25;
  const bw = hasNoto ? ("bold" as const) : undefined;
  switch (template) {
    case "classic":
      return { font: "Times-Roman", bold: "Times-Bold", accent: "#111111", base: base + 0.5, headerAlign: "center", rule: true, sectionCase: "upper" };
    case "minimal":
      return { font: SANS, bold: SANS_BOLD, boldWeight: bw, accent: "#111111", base, headerAlign: "left", rule: false, sectionCase: "none" };
    default:
      return { font: SANS, bold: SANS_BOLD, boldWeight: bw, accent, base, headerAlign: "left", rule: true, sectionCase: "upper" };
  }
}

/** "https://www.github.com/x/y" -> "github.com" (glyph-safe link label). */
function hostOf(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return "link"; }
}

function styles(t: Theme) {
  return StyleSheet.create({
    page: { fontFamily: t.font, fontSize: t.base, lineHeight: 1.35, color: "#1a1a1a", paddingTop: 40, paddingBottom: 44, paddingHorizontal: 44 },
    name: { fontFamily: t.bold, fontWeight: t.boldWeight, fontSize: t.base * 2.1, lineHeight: 1.2, marginBottom: 2, color: t.accent, textAlign: t.headerAlign },
    headline: { fontSize: t.base * 1.1, marginTop: 2, textAlign: t.headerAlign, color: "#333" },
    contact: { marginTop: 4, textAlign: t.headerAlign, color: "#444", fontSize: t.base * 0.92 },
    section: { marginTop: 12 },
    sectionTitle: { fontFamily: t.bold, fontWeight: t.boldWeight, fontSize: t.base * 1.15, color: t.accent, textTransform: t.sectionCase === "upper" ? "uppercase" : "none", letterSpacing: t.sectionCase === "upper" ? 0.8 : 0, paddingBottom: 2, marginBottom: 5, borderBottomWidth: t.rule ? 0.8 : 0, borderBottomColor: t.accent },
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
    footer: { position: "absolute", bottom: 20, left: 44, right: 44, fontSize: 8, color: "#888", textAlign: "right" },
  });
}

export function ResumeDocument({ data, templateId }: { data: ResumeData; templateId: TemplateId }) {
  const t = theme(templateId, data.config.accent, data.config.fontSize);
  const s = styles(t);
  const contactLine = [...data.contact, ...data.links.map((l) => l.url.replace(/^https?:\/\/(www\.)?/, ""))];

  return (
    <Document title={`${data.name || "Resume"}`} author={data.name} producer="CareerOS">
      <Page size="A4" style={s.page} wrap>
        <View>
          <Text style={s.name}>{data.name || "Your Name"}</Text>
          {data.headline ? <Text style={s.headline}>{data.headline}</Text> : null}
          {contactLine.length ? <Text style={s.contact}>{contactLine.join("  ·  ")}</Text> : null}
        </View>

        {data.sections.map((sec) => (
          <View key={sec.key} style={s.section}>
            <Text style={s.sectionTitle} minPresenceAhead={40}>{sec.title}</Text>
            {sec.summaryText ? <Text>{sec.summaryText}</Text> : null}

            {sec.key === "skills" ? (
              <View style={s.skillsWrap}>
                {sec.items.map((i, idx) => <Text key={i.id} style={s.skill}>{i.title}{idx < sec.items.length - 1 ? "  ·" : ""}</Text>)}
              </View>
            ) : sec.key === "languages" ? (
              <Text>{sec.items.map((i) => `${i.title} (${i.subtitle})`).join("  ·  ")}</Text>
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
