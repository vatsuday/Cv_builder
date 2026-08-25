import { Document, Packer, Paragraph, TextRun, AlignmentType, HeadingLevel, BorderStyle } from "docx";
import type { ResumeData, RenderSection } from "./build";

/* ATS-friendly DOCX: single column, real headings, real bullet lists, no tables or text boxes. */

function heading(text: string, accent: string) {
  return new Paragraph({
    spacing: { before: 200, after: 80 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: accent.replace("#", "") } },
    children: [new TextRun({ text: text.toUpperCase(), bold: true, size: 24, color: accent.replace("#", "") })],
  });
}

function itemParagraphs(sec: RenderSection): Paragraph[] {
  if (sec.inline) return [new Paragraph({ children: [new TextRun({ text: sec.items.map((i) => i.title).join("  ·  "), size: 21 })] })];
  const out: Paragraph[] = [];
  for (const i of sec.items) {
    out.push(new Paragraph({
      spacing: { before: 120, after: 20 },
      children: [new TextRun({ text: i.title, bold: true, size: 22 }), ...(i.dateRange ? [new TextRun({ text: `\t${i.dateRange}`, size: 20, color: "555555" })] : [])],
      tabStops: [{ type: "right", position: 9000 }],
    }));
    if (i.subtitle) out.push(new Paragraph({ children: [new TextRun({ text: i.subtitle, size: 21, color: "444444" })] }));
    if (i.description) out.push(new Paragraph({ children: [new TextRun({ text: i.description, size: 21 })] }));
    for (const b of i.bullets) out.push(new Paragraph({ bullet: { level: 0 }, spacing: { after: 20 }, children: [new TextRun({ text: b, size: 21 })] }));
    if (i.tags.length) out.push(new Paragraph({ children: [new TextRun({ text: i.tags.join(", "), size: 20, color: "555555", italics: true })] }));
  }
  return out;
}

export async function renderResumeDocx(data: ResumeData): Promise<Buffer> {
  const accent = data.config.accent;
  const children: Paragraph[] = [
    new Paragraph({ alignment: AlignmentType.LEFT, heading: HeadingLevel.TITLE, children: [new TextRun({ text: data.name || "Your Name", bold: true, size: 40, color: accent.replace("#", "") })] }),
  ];
  if (data.headline) children.push(new Paragraph({ children: [new TextRun({ text: data.headline, size: 24, color: "333333" })] }));
  const contact = [...data.contact, ...data.links.map((l) => l.url.replace(/^https?:\/\/(www\.)?/, ""))];
  if (contact.length) children.push(new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: contact.join("  ·  "), size: 20, color: "444444" })] }));
  for (const sec of data.sections) {
    children.push(heading(sec.title, accent));
    if (sec.summaryText) children.push(new Paragraph({ children: [new TextRun({ text: sec.summaryText, size: 21 })] }));
    children.push(...itemParagraphs(sec));
  }
  const doc = new Document({ creator: "CareerOS", title: data.name || "Resume", sections: [{ properties: { page: { margin: { top: 720, bottom: 720, left: 720, right: 720 } } }, children }] });
  return Packer.toBuffer(doc);
}
