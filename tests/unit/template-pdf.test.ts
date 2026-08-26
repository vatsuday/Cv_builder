// @vitest-environment node
import { describe, it, expect } from "vitest";
import { TEMPLATES, normalizeConfig, type TemplateId } from "@/features/resume/schemas";
import { SIDEBAR_TYPES, TEMPLATE_SPECS } from "@/features/resume/template-specs";
import { contentToResumeData, type ResumeSectionKey } from "@/features/resume/build";
import { renderResumePdf } from "@/features/resume/pdf";
import { contentSchema, type ResumeContent } from "@/features/resume/content";

/* ATS verification harness (runs for EVERY template in the registry):
   - correct text extraction: every piece of content must appear in the extracted text
   - correct reading order: matches the template's DECLARED structure (section display
     order, sidebar partition) and stays linear — overlapping or scrambled text would
     break the ordered checks
   - no cut-off content / correct page breaks: long resumes span pages with nothing dropped
   - structural distinctness: no two templates share the same spec */

async function extract(buf: Buffer): Promise<{ text: string; pages: number }> {
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: new Uint8Array(buf) });
  try {
    const res = await parser.getText();
    return { text: res.text, pages: res.pages.length };
  } finally {
    await parser.destroy().catch(() => {});
  }
}

function sample(): ResumeContent {
  return contentSchema.parse({
    header: { name: "Ravi Kumar", title: "Full-Stack Developer", email: "ravi@example.com", phone: "+91 90000 11111", location: "Bengaluru, India", links: ["https://github.com/ravi"] },
    sections: [
      { id: "s1", type: "summary", title: "Professional Summary", text: "Full-stack developer with 5 years of experience shipping React applications at scale.", items: [] },
      { id: "s2", type: "experience", title: "Experience", text: "", items: [
        { id: "i1", title: "Software Engineer", subtitle: "Zeta Labs", dateRange: "Jan 2021 - Present", location: "Remote", description: "Payments platform team.", bullets: ["Built a billing dashboard used by 300 merchants", "Reduced checkout latency by 40 percent"], tags: ["React", "Node.js"] },
        { id: "i2", title: "Junior Developer", subtitle: "Acme Corp", dateRange: "Jun 2019 - Dec 2020", location: "", description: "", bullets: ["Automated regression suite saving 6 hours weekly"], tags: [] },
      ] },
      { id: "s3", type: "projects", title: "Projects", text: "", items: [{ id: "i5", title: "OpenBudget Tracker", subtitle: "", dateRange: "2022", location: "", description: "Personal finance web app.", bullets: ["Reached 2000 monthly users organically"], tags: [] }] },
      { id: "s4", type: "education", title: "Education", text: "", items: [{ id: "i3", title: "B.Tech Computer Science", subtitle: "KIT", dateRange: "2015 - 2019", location: "", description: "", bullets: [], tags: [] }] },
      { id: "s5", type: "skills", title: "Skills", text: "", items: [{ id: "i4", title: "", subtitle: "", dateRange: "", location: "", description: "", bullets: [], tags: ["TypeScript", "PostgreSQL", "Docker", "GraphQL"] }] },
    ],
  });
}

/** Needles per section, keyed like the renderer keys sections. Experience needles
    follow the template's item layout (company-first renders employer above the role). */
function sectionNeedles(id: TemplateId): Record<string, string[]> {
  const companyFirst = TEMPLATE_SPECS[id].itemLayout === "company-first";
  return {
    summary: ["Professional Summary", "shipping React applications"],
    experience: [
      "Experience",
      ...(companyFirst ? ["Zeta Labs", "Software Engineer"] : ["Software Engineer", "Zeta Labs"]),
      "billing dashboard used by 300 merchants", "checkout latency by 40 percent",
      ...(companyFirst ? ["Acme Corp", "Junior Developer"] : ["Junior Developer", "Acme Corp"]),
      "Automated regression suite",
    ],
    projects: ["Projects", "OpenBudget Tracker", "2000 monthly users"],
    education: ["Education", "B.Tech Computer Science"],
    skills: ["Skills", "TypeScript"],
  };
}
const CONTENT_ORDER: ResumeSectionKey[] = ["summary", "experience", "projects", "education", "skills"];

/** Mirror of the renderer's display logic: priority sort, then sidebar partition. */
function expectedSectionOrder(id: TemplateId): ResumeSectionKey[] {
  const spec = TEMPLATE_SPECS[id];
  const ranked = CONTENT_ORDER
    .map((key, idx) => ({ key, rank: spec.sectionPriority[key] ?? 100 + idx }))
    .sort((a, b) => a.rank - b.rank)
    .map((x) => x.key);
  if (spec.layout !== "sidebar-left" && spec.layout !== "sidebar-right") return ranked;
  const side = ranked.filter((k) => SIDEBAR_TYPES.has(k));
  const main = ranked.filter((k) => !SIDEBAR_TYPES.has(k));
  return spec.layout === "sidebar-left" ? [...side, ...main] : [...main, ...side];
}

/** Assert every needle appears, and in the given order (case-insensitive). */
function expectOrdered(text: string, needles: string[], ctx: string) {
  const hay = text.toLowerCase().replace(/\s+/g, " ");
  let cursor = -1;
  for (const n of needles) {
    // Search only past the previous match: "appears after" is the reading-order contract.
    const idx = hay.indexOf(n.toLowerCase().replace(/\s+/g, " "), cursor + 1);
    expect(idx, `${ctx}: "${n}" missing or out of reading order (after offset ${cursor})`).toBeGreaterThan(cursor);
    cursor = idx;
  }
}

describe("template registry", () => {
  it("has 15-20 templates and every spec is structurally unique", () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(15);
    expect(TEMPLATES.length).toBeLessThanOrEqual(20);
    const fingerprints = TEMPLATES.map((t) => JSON.stringify(TEMPLATE_SPECS[t.id]));
    expect(new Set(fingerprints).size, "two templates share an identical spec").toBe(TEMPLATES.length);
  });
});

describe("every template produces an ATS-readable PDF", () => {
  const content = sample();
  const data = contentToResumeData(content, normalizeConfig({}));

  for (const t of TEMPLATES) {
    it(`${t.id}: text extracts completely, in the template's declared order`, async () => {
      const pdf = await renderResumePdf(data, t.id);
      expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
      const { text } = await extract(pdf);

      // Header first, then every section's needles in this template's display order.
      const needles = ["Ravi Kumar", "Full-Stack Developer", ...expectedSectionOrder(t.id).flatMap((k) => sectionNeedles(t.id)[k])];
      expectOrdered(text, needles, t.id);
      // Contact details and every skill present (position varies by header/skill style).
      for (const bit of ["ravi@example.com", "+91 90000 11111", "Bengaluru", "PostgreSQL", "Docker", "GraphQL", "github.com"]) {
        expect(text.toLowerCase(), `${t.id}: "${bit}" missing`).toContain(bit.toLowerCase());
      }
    });
  }

  it("long content breaks across pages without losing anything (all templates)", async () => {
    const long = sample();
    const exp = long.sections[1];
    exp.items = Array.from({ length: 10 }, (_, k) => ({
      id: `x${k}`, title: `Role Number ${k + 1}`, subtitle: `Company ${k + 1}`, dateRange: "2020 - 2021", location: "",
      description: "Owned delivery of a customer-facing feature area end to end.",
      bullets: [
        `Delivered milestone alpha-${k + 1} on schedule with measurable quality gains`,
        `Mentored two junior engineers through project cycle ${k + 1}`,
        `Cut infrastructure cost for workload ${k + 1} by double digits`,
      ], tags: ["Ownership"],
    }));
    const longData = contentToResumeData(long, normalizeConfig({}));

    for (const t of TEMPLATES) {
      const pdf = await renderResumePdf(longData, t.id);
      const { text, pages } = await extract(pdf);
      expect(pages, `${t.id}: expected multi-page output`).toBeGreaterThanOrEqual(2);
      // First and last content survive pagination; every role heading is present.
      for (let k = 1; k <= 10; k++) expect(text, `${t.id}: role ${k} lost at a page break`).toContain(`Role Number ${k}`);
      expect(text).toContain("alpha-1");
      expect(text).toContain("Cut infrastructure cost for workload 10");
      expect(text).toContain("TypeScript"); // skills section intact wherever the template places it
    }
  }, 180_000);
});
