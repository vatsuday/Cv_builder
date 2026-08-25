import { describe, it, expect } from "vitest";
import { checkFabrication } from "@/features/enhance/fabrication";
import { collectTargets } from "@/features/enhance/shared";
import { mockImprove } from "@/lib/ai/mock";
import { blankContent } from "@/features/resume/content";

describe("checkFabrication", () => {
  it("passes pure rewording", () => {
    const r = checkFabrication("worked on inventory project", "Developed inventory project.");
    expect(r.ok).toBe(true);
  });
  it("blocks invented numbers and metrics", () => {
    expect(checkFabrication("Built a website", "Built a website used by 50,000 users").ok).toBe(false);
    expect(checkFabrication("Improved performance", "Improved performance by 40%").addedNumbers).toContain("40%");
  });
  it("blocks invented technologies/proper nouns", () => {
    const r = checkFabrication("Built the backend", "Built the backend using Kubernetes and Kafka");
    expect(r.ok).toBe(false);
    expect(r.addedClaims).toEqual(expect.arrayContaining(["Kubernetes", "Kafka"]));
  });
  it("allows re-use of facts already present (case-insensitive)", () => {
    expect(checkFabrication("java and spring boot experience", "Java and Spring Boot experience.").ok).toBe(true);
    expect(checkFabrication("Reduced latency by 35%", "Cut latency by 35%.").ok).toBe(true);
  });
});

describe("collectTargets", () => {
  it("finds summary, bullets and descriptions but skips trivial text", () => {
    const c = blankContent();
    c.sections = [
      { id: "s1", type: "summary", title: "Summary", text: "A reasonably long professional summary sentence here.", items: [] },
      { id: "s2", type: "experience", title: "Experience", text: "", items: [{ id: "i1", title: "Engineer", subtitle: "Acme", location: "", dateRange: "2022", description: "Owned the billing subsystem.", bullets: ["Built the API", "ok"], tags: [] }] },
    ];
    const t = collectTargets(c);
    expect(t.map((x) => x.field)).toEqual(["summary", "bullet", "description"]); // "ok" (2 chars) skipped
    expect(t.find((x) => x.field === "bullet")?.original).toBe("Built the API");
  });
});

describe("mockImprove (offline enhancer) never adds numbers", () => {
  it("rewrites weak openers without inventing metrics", () => {
    const r = mockImprove("responsible for the payments module");
    expect(r.improved).toMatch(/^Developed/);
    expect(r.improved).not.toMatch(/\d/);
    expect(checkFabrication("responsible for the payments module", r.improved).ok).toBe(true);
  });
});
