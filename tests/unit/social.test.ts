import { describe, it, expect } from "vitest";
import { analyzeLinkedin } from "@/features/linkedin/analyze";
import { linkedinSchema } from "@/features/linkedin/schemas";
import { analyzeGithub } from "@/features/github/analyze";
import { mockSnapshot } from "@/features/github/client";
import { SECTION_KEYS } from "@/features/profile/sections";
import type { FullProfile } from "@/features/profile/readiness";

function profile(): FullProfile {
  return {
    basics: { id: "p", updatedAt: new Date(), firstName: "A", lastName: "B", headline: "Backend Developer", email: "", phone: "", city: "", country: "", summary: "", objective: "", targetRoles: ["Backend Developer"], targetIndustries: [], interests: [] },
    sections: {
      ...(Object.fromEntries(SECTION_KEYS.map((k) => [k, []])) as unknown as FullProfile["sections"]),
      skills: ["Java", "Spring Boot", "PostgreSQL"].map((n, i) => ({ id: `s${i}`, name: n, enabled: true })),
      experiences: [{ id: "e1", title: "Engineer", company: "X", highlights: ["Cut costs 20%"], technologies: [], enabled: true }],
    },
  };
}

describe("analyzeLinkedin", () => {
  it("scores an empty LinkedIn low with headline/about advice first", () => {
    const r = analyzeLinkedin(linkedinSchema.parse({}), profile());
    expect(r.score).toBeLessThan(30);
    const top = r.checks.filter((c) => !c.ok).sort((a, b) => b.weight - a.weight)[0];
    expect(["hl-role", "ab-present"]).toContain(top.key);
  });
  it("rewards a strong headline, about and matching skills", () => {
    const li = linkedinSchema.parse({
      headline: "Backend Developer · Java, Spring Boot, PostgreSQL",
      about: "I build reliable backend services with Java and Spring Boot on PostgreSQL. Over 3 years I've shipped APIs serving 2M requests/day. " + "I care about clean code and observability. ".repeat(4) + "Reach out if you're hiring.",
      skills: ["Java", "Spring Boot", "PostgreSQL", "Docker", "Kafka", "REST", "Git", "SQL", "Linux", "Redis"],
      customUrl: "https://linkedin.com/in/a-b",
      featured: ["Portfolio"],
    }, );
    const r = analyzeLinkedin(li, profile());
    expect(r.score).toBeGreaterThanOrEqual(90);
    expect(r.areas.headline).toBe(100);
  });
  it("validates headline length and custom URL format", () => {
    expect(linkedinSchema.safeParse({ headline: "x".repeat(221) }).success).toBe(false);
    expect(linkedinSchema.safeParse({ customUrl: "https://example.com/me" }).success).toBe(false);
    expect(linkedinSchema.safeParse({ customUrl: "https://www.linkedin.com/in/me-123/" }).success).toBe(true);
  });
});

describe("analyzeGithub", () => {
  it("only claims what was fetched and flags missing README/description", () => {
    const r = analyzeGithub(mockSnapshot("mock"), new Date().toISOString());
    expect(r.checks.find((c) => c.key === "readme")?.ok).toBe(false);
    expect(r.checks.find((c) => c.key === "repo-readme")?.advice).toContain("portfolio");
    expect(r.checks.find((c) => c.key === "desc")?.advice).toContain("portfolio");
    expect(r.languages.map((l) => l.name)).toEqual(["Java", "TypeScript"]); // forks excluded
    expect(r.score).toBeLessThan(60);
  });
});
