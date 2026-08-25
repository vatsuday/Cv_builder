// @vitest-environment node
import { describe, it, expect } from "vitest";
import { renderResumePdf } from "@/features/resume/pdf";
import { buildResumeData } from "@/features/resume/build";
import { normalizeConfig, TEMPLATES } from "@/features/resume/schemas";
import { SECTION_KEYS } from "@/features/profile/sections";
import type { FullProfile } from "@/features/profile/readiness";

const pageCount = (pdf: Buffer) => (pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length;

function bigProfile(): FullProfile {
  const long = "Very ".repeat(20) + "Long";
  return {
    basics: { id: "p", updatedAt: new Date(), firstName: "Venkatanarasimharajuvaripeta", lastName: "Krishnamurthy-O'Brien", headline: `${long} Headline & <Special> "Chars" – é ñ ü`, email: "a@b.io", phone: "+91 90000 00000", city: "Bengaluru", country: "India", summary: "Summary. ".repeat(60), objective: "", targetRoles: [], targetIndustries: [], interests: [] },
    sections: {
      ...(Object.fromEntries(SECTION_KEYS.map((k) => [k, []])) as unknown as FullProfile["sections"]),
      experiences: Array.from({ length: 8 }, (_, i) => ({ id: `e${i}`, title: `${long} Title ${i}`, company: `Company ${i}`, startDate: "2019-01-01T00:00:00Z", endDate: "2020-01-01T00:00:00Z", description: "Desc. ".repeat(40), highlights: Array.from({ length: 5 }, (_, j) => `Achievement ${j} with numbers 12% and symbols • – —`), technologies: ["Java", "Spring", "Kafka"], enabled: true })),
      projects: Array.from({ length: 6 }, (_, i) => ({ id: `p${i}`, name: `Project ${i} ${long}`, description: "Text. ".repeat(30), highlights: [], technologies: ["TS"], url: "https://example.com", enabled: true })),
      skills: Array.from({ length: 40 }, (_, i) => ({ id: `s${i}`, name: `Skill${i}`, enabled: true })),
      educations: [{ id: "ed", institution: "IIT", degree: "B.Tech", field: "CSE", grade: "9.1", startDate: "2015-07-01T00:00:00Z", endDate: "2019-05-01T00:00:00Z", enabled: true }],
    },
  };
}

describe("renderResumePdf", () => {
  it("renders every template for an empty profile without throwing", async () => {
    const empty: FullProfile = { basics: { id: "p", updatedAt: new Date(), firstName: "", lastName: "", headline: "", email: "", phone: "", city: "", country: "", summary: "", objective: "", targetRoles: [], targetIndustries: [], interests: [] }, sections: Object.fromEntries(SECTION_KEYS.map((k) => [k, []])) as unknown as FullProfile["sections"] };
    for (const t of TEMPLATES) {
      const pdf = await renderResumePdf(buildResumeData(empty, normalizeConfig({})), t.id);
      expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
      expect(pageCount(pdf)).toBe(1);
    }
  }, 30_000);

  it("paginates a very long profile with long names and special characters", async () => {
    const pdf = await renderResumePdf(buildResumeData(bigProfile(), normalizeConfig({ fontSize: "large" })), "modern");
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pageCount(pdf)).toBeGreaterThan(2);
  }, 30_000);
});
