import { Document, Packer, Paragraph, TextRun, AlignmentType, HeadingLevel, BorderStyle, ShadingType, type IBorderOptions } from "docx";
import type { ResumeData, RenderItem, RenderSection } from "./build";
import { resolveTemplateId } from "./schemas";
import { TEMPLATE_SPECS, type TemplateSpec } from "./template-specs";

/* Template-aware, ATS-friendly DOCX: fonts, heading treatment, name styling, item
   layout, skills style and section display order follow the chosen template's spec.
   Deliberately stays single column with real headings and real bullet lists — no
   tables or text boxes, so extraction order is always linear even for templates
   whose PDF uses sidebar columns. */

type Style = {
  spec: TemplateSpec;
  accent: string;   // hex without '#'
  body: string;     // body font family
  head: string;     // heading font family
  center: boolean;  // centered header
};

function resolveStyle(templateId: string, config: ResumeData["config"]): Style {
  const spec = TEMPLATE_SPECS[resolveTemplateId(templateId)];
  const serif = spec.font === "serif" || config.fontFamily === "serif";
  const body = serif ? "Georgia" : "Calibri";
  const head = spec.font === "mono-head" ? "Courier New" : body;
  const CONFIG_DEFAULT = "#2563eb";
  const chosen = config.accent.toLowerCase() !== CONFIG_DEFAULT ? config.accent : (spec.defaultAccent ?? CONFIG_DEFAULT);
  const accent = (spec.accentUse === "none" ? "#111111" : chosen).replace("#", "");
  return { spec, accent, body, head, center: spec.header === "center" || spec.header === "band" };
}

/** Display order mirrors the PDF: template priority hints first, then content order. */
function orderSections(sections: RenderSection[], spec: TemplateSpec): RenderSection[] {
  return sections
    .map((sec, idx) => ({ sec, rank: spec.sectionPriority[sec.key] ?? 100 + idx }))
    .sort((a, b) => a.rank - b.rank)
    .map((x) => x.sec);
}

function heading(text: string, st: Style): Paragraph {
  const { spec, accent, head } = st;
  const caps = spec.sectionCase === "uppercase" || spec.sectionStyle === "caps-only";
  const color = spec.sectionStyle === "caps-only" ? "555555" : spec.accentUse === "none" ? "111111" : accent;
  const rule: IBorderOptions = { style: BorderStyle.SINGLE, size: spec.sectionStyle === "thick-rule" ? 16 : 6, color: spec.sectionStyle === "thick-rule" ? "222222" : color };
  const border =
    spec.sectionStyle === "double-rule" ? { bottom: { style: BorderStyle.DOUBLE, size: 6, color } as IBorderOptions } :
    spec.sectionStyle === "rule" || spec.sectionStyle === "thick-rule" ? { bottom: rule } :
    spec.sectionStyle === "left-bar" ? { left: { style: BorderStyle.SINGLE, size: 24, color: accent } as IBorderOptions } :
    undefined;
  return new Paragraph({
    spacing: { before: 200, after: 80 },
    alignment: spec.headingAlign === "center" ? AlignmentType.CENTER : AlignmentType.LEFT,
    border,
    shading: spec.sectionStyle === "boxed" ? { type: ShadingType.CLEAR, fill: "F1F3F6" } : undefined,
    indent: spec.sectionStyle === "left-bar" ? { left: 100 } : undefined,
    children: [new TextRun({ text: caps ? text.toUpperCase() : text, bold: true, size: spec.sectionStyle === "caps-only" ? 20 : 24, color, font: head, underline: spec.sectionStyle === "underline" ? {} : undefined })],
  });
}

function skillParagraphs(sec: RenderSection, st: Style): Paragraph[] {
  const names = sec.items.map((i) => i.title).filter(Boolean);
  const { spec, body } = st;
  if (spec.skillStyle === "two-col" || spec.skillStyle === "chips") {
    // Bullet list: the most robust DOCX rendering for skill collections.
    return names.map((n) => new Paragraph({ bullet: { level: 0 }, spacing: { after: 10 }, children: [new TextRun({ text: n, size: 21, font: body })] }));
  }
  if (spec.skillStyle === "lines") {
    const rows: string[] = [];
    for (let k = 0; k < names.length; k += 6) rows.push(names.slice(k, k + 6).join("  ·  "));
    return rows.map((r) => new Paragraph({ children: [new TextRun({ text: r, size: 21, font: body })] }));
  }
  return [new Paragraph({ children: [new TextRun({ text: names.join(spec.skillStyle === "comma" ? ", " : "  ·  "), size: 21, font: body })] })];
}

function itemParagraphs(i: RenderItem, st: Style): Paragraph[] {
  const { spec, body } = st;
  const out: Paragraph[] = [];
  const date = (text: string) => new TextRun({ text, size: 20, color: "555555", font: body });

  if (spec.itemLayout === "company-first" && i.subtitle) {
    out.push(new Paragraph({
      spacing: { before: 120, after: 20 },
      children: [new TextRun({ text: i.subtitle, bold: true, size: 22, font: body }), ...(i.dateRange ? [date(`\t${i.dateRange}`)] : [])],
      tabStops: [{ type: "right", position: 9000 }],
    }));
    out.push(new Paragraph({ children: [new TextRun({ text: i.title, size: 21, color: "444444", font: body })] }));
  } else if (spec.itemLayout === "date-left") {
    out.push(new Paragraph({
      spacing: { before: 120, after: 20 },
      children: [...(i.dateRange ? [date(`${i.dateRange}    `)] : []), new TextRun({ text: i.title, bold: true, size: 22, font: body })],
    }));
    if (i.subtitle) out.push(new Paragraph({ children: [new TextRun({ text: i.subtitle, size: 21, color: "444444", italics: spec.subtitleItalic, font: body })] }));
  } else {
    const inline = spec.datePlacement === "inline";
    out.push(new Paragraph({
      spacing: { before: 120, after: 20 },
      children: [
        new TextRun({ text: i.title, bold: true, size: 22, font: body }),
        ...(i.dateRange ? [date(inline ? `  —  ${i.dateRange}` : `\t${i.dateRange}`)] : []),
      ],
      tabStops: inline ? undefined : [{ type: "right", position: 9000 }],
    }));
    if (i.subtitle) out.push(new Paragraph({ children: [new TextRun({ text: i.subtitle, size: 21, color: "444444", italics: spec.subtitleItalic, font: body })] }));
  }
  if (i.description) out.push(new Paragraph({ children: [new TextRun({ text: i.description, size: 21, font: body })] }));
  for (const b of i.bullets) out.push(new Paragraph({ bullet: { level: 0 }, spacing: { after: 20 }, children: [new TextRun({ text: b, size: 21, font: body })] }));
  if (i.tags.length) out.push(new Paragraph({ children: [new TextRun({ text: i.tags.join(", "), size: 20, color: "555555", italics: true, font: body })] }));
  return out;
}

export async function renderResumeDocx(data: ResumeData, templateId: string = "ats-professional"): Promise<Buffer> {
  const st = resolveStyle(templateId, data.config);
  const { spec, accent, body, head, center } = st;
  const align = center ? AlignmentType.CENTER : AlignmentType.LEFT;

  const name = data.name || "Your Name";
  const words = name.trim().split(/\s+/);
  const nameRuns = spec.nameStyle === "two-tone" && words.length > 1
    ? [
        new TextRun({ text: `${words.slice(0, -1).join(" ")} `, size: 40, color: "777777", font: head }),
        new TextRun({ text: words[words.length - 1], bold: true, size: 40, color: spec.accentUse !== "none" ? accent : "111111", font: head }),
      ]
    : [new TextRun({ text: spec.nameCase === "uppercase" ? name.toUpperCase() : name, bold: true, size: 40, color: spec.accentUse !== "none" ? accent : "111111", font: head })];

  const children: Paragraph[] = [new Paragraph({ alignment: align, heading: HeadingLevel.TITLE, children: nameRuns })];
  if (data.headline) children.push(new Paragraph({ alignment: align, children: [new TextRun({ text: data.headline, size: 24, color: "333333", font: body })] }));
  const contact = [...data.contact, ...data.links.map((l) => l.url.replace(/^https?:\/\/(www\.)?/, ""))];
  if (contact.length) {
    children.push(new Paragraph({
      alignment: align, spacing: { after: 80 },
      border: spec.headerRule ? { bottom: { style: BorderStyle.SINGLE, size: 6, color: "999999" } } : undefined,
      children: [new TextRun({ text: contact.join("  ·  "), size: 20, color: "444444", font: body })],
    }));
  }

  for (const sec of orderSections(data.sections, spec)) {
    children.push(heading(sec.title, st));
    if (sec.summaryText) children.push(new Paragraph({ children: [new TextRun({ text: sec.summaryText, size: 21, font: body })] }));
    if (sec.inline) children.push(...skillParagraphs(sec, st));
    else for (const i of sec.items) children.push(...itemParagraphs(i, st));
  }

  const doc = new Document({
    creator: "CareerOS", title: data.name || "Resume",
    styles: { default: { document: { run: { font: body } } } },
    sections: [{ properties: { page: { margin: { top: 720, bottom: 720, left: 720, right: 720 } } }, children }],
  });
  return Packer.toBuffer(doc);
}
