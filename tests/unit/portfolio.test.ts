import { describe, it, expect } from "vitest";
import { buildPortfolioData } from "@/features/portfolio/build";
import { normalizePortfolioConfig, slugify, updatePortfolioSchema } from "@/features/portfolio/schemas";
import { SECTION_KEYS } from "@/features/profile/sections";
import type { FullProfile } from "@/features/profile/readiness";

function profile(): FullProfile {
  return {
    basics: { id: "p", updatedAt: new Date(), firstName: "Ravi", lastName: "Ó Brien", headline: "Dev", email: "ravi@x.io", phone: "+91 1", city: "Goa", country: "India", summary: "Hi.", objective: "", targetRoles: [], targetIndustries: [], interests: [] },
    sections: {
      ...(Object.fromEntries(SECTION_KEYS.map((k) => [k, []])) as unknown as FullProfile["sections"]),
      skills: [{ id: "1", name: "Java", enabled: true }, { id: "2", name: "Secret", enabled: false }],
      socialLinks: [{ id: "l", platform: "github", url: "https://github.com/ravi", enabled: true }],
    },
  };
}

describe("portfolio", () => {
  it("hides contact details unless explicitly allowed and omits empty/disabled sections", () => {
    const d = buildPortfolioData(profile(), normalizePortfolioConfig({}));
    expect(d.email).toBeNull();
    expect(d.phone).toBeNull();
    expect(d.skills.map((s) => s.name)).toEqual(["Java"]);
    expect(d.sections).toEqual(["about", "skills", "contact"]);
    const d2 = buildPortfolioData(profile(), normalizePortfolioConfig({ showEmail: true, sections: { skills: false } }));
    expect(d2.email).toBe("ravi@x.io");
    expect(d2.sections).not.toContain("skills");
  });
  it("slugifies names safely and validates slugs", () => {
    expect(slugify("Ravi Ó Brien")).toBe("ravi-o-brien");
    expect(slugify("!!!")).toBe("me");
    expect(updatePortfolioSchema.safeParse({ slug: "Bad Slug" }).success).toBe(false);
    expect(updatePortfolioSchema.parse({ slug: "Good-Slug" }).slug).toBe("good-slug");
  });
});
