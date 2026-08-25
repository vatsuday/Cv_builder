import { describe, it, expect } from "vitest";
import { buildResumeData, resumeToPlainText } from "@/features/resume/build";
import { normalizeConfig } from "@/features/resume/schemas";
import { SECTION_KEYS } from "@/features/profile/sections";
import type { FullProfile } from "@/features/profile/readiness";

function profile(): FullProfile {
  return {
    basics: { id: "p", updatedAt: new Date(), firstName: "Priya", lastName: "Sharma", headline: "Backend Developer", email: "p@x.io", phone: "+91 98765 43210", city: "Pune", country: "India", summary: "Profile summary.", objective: "", targetRoles: [], targetIndustries: [], interests: [] },
    sections: {
      ...(Object.fromEntries(SECTION_KEYS.map((k) => [k, []])) as unknown as FullProfile["sections"]),
      experiences: [
        { id: "e1", title: "Engineer", company: "Acme", kind: "work", startDate: "2022-01-01T00:00:00Z", current: true, highlights: ["Cut latency 40%"], technologies: ["Java"], enabled: true },
        { id: "e2", title: "Intern", company: "Beta", kind: "internship", startDate: "2021-06-01T00:00:00Z", endDate: "2021-08-01T00:00:00Z", highlights: [], technologies: [], enabled: false },
      ],
      skills: [{ id: "s1", name: "Java", enabled: true }, { id: "s2", name: "Docker", enabled: true }],
      socialLinks: [{ id: "l1", platform: "github", url: "https://github.com/priya", enabled: true }],
    },
  };
}

describe("buildResumeData", () => {
  it("merges profile with default config, skipping hidden items and empty sections", () => {
    const d = buildResumeData(profile(), normalizeConfig({}));
    expect(d.name).toBe("Priya Sharma");
    expect(d.links[0].url).toContain("github.com");
    const keys = d.sections.map((s) => s.key);
    expect(keys).toEqual(["summary", "experiences", "skills"]);
    expect(d.sections[1].items).toHaveLength(1); // e2 is disabled
    expect(d.sections[1].items[0].dateRange).toBe("Jan 2022 – Present");
  });

  it("applies overrides, exclusions, section toggles and order", () => {
    const cfg = normalizeConfig({ overrides: { summary: "Tailored.", headline: "Java Dev" }, excludedItemIds: ["s2"], sections: [{ key: "skills", enabled: true }, { key: "summary", enabled: false }] });
    const d = buildResumeData(profile(), cfg);
    expect(d.headline).toBe("Java Dev");
    expect(d.sections[0].key).toBe("skills");
    expect(d.sections[0].items.map((i) => i.title)).toEqual(["Java"]);
    expect(d.sections.find((s) => s.key === "summary")).toBeUndefined();
  });

  it("produces ATS-friendly plain text", () => {
    const text = resumeToPlainText(buildResumeData(profile(), normalizeConfig({})));
    expect(text).toContain("EXPERIENCE");
    expect(text).toContain("- Cut latency 40%");
    expect(text).toContain("Java");
  });

  it("normalizes legacy configs by appending missing sections", () => {
    const cfg = normalizeConfig({ sections: [{ key: "skills", enabled: true }] });
    expect(cfg.sections[0].key).toBe("skills");
    expect(cfg.sections.length).toBe(11);
  });
});
