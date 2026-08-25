import { describe, it, expect } from "vitest";
import { analyzeGap } from "@/features/career/analyze";
import { generateQuestions, heuristicEvaluate } from "@/features/career/interview";
import { findRole, ROLES } from "@/features/career/roles";
import { SECTION_KEYS } from "@/features/profile/sections";
import type { FullProfile } from "@/features/profile/readiness";

function profile(): FullProfile {
  return {
    basics: { id: "p", updatedAt: new Date(), firstName: "T", lastName: "U", headline: "", email: "", phone: "", city: "", country: "", summary: "", objective: "", targetRoles: ["Backend Developer"], targetIndustries: [], interests: [] },
    sections: {
      ...(Object.fromEntries(SECTION_KEYS.map((k) => [k, []])) as unknown as FullProfile["sections"]),
      skills: ["Java", "Spring Boot", "SQL", "Git"].map((n, i) => ({ id: `s${i}`, name: n, enabled: true })),
      projects: [{ id: "p1", name: "Inventory API", technologies: ["PostgreSQL", "Docker"], enabled: true }],
    },
  };
}

describe("career growth", () => {
  it("finds roles by id/title and computes gaps with required-first priority", () => {
    const role = findRole("Backend Developer")!;
    expect(role.id).toBe("backend");
    const g = analyzeGap(profile(), role);
    expect(g.have).toEqual(expect.arrayContaining(["Java", "Spring Boot", "SQL", "Git", "PostgreSQL", "Docker"])); // project tech counts
    expect(g.gaps.find((x) => x.name === "REST")?.priority).toBe("high");
    expect(g.gaps.find((x) => x.name === "Kafka")?.priority).not.toBe("high");
    expect(g.coverage).toBeGreaterThan(50);
    expect(g.roadmap[0].skill).toBe(g.gaps[0].name);
    expect(g.roadmap.every((r) => /genuinely uses/.test(r.proveIt))).toBe(true);
  });
  it("every role catalogue entry has required skills and project ideas", () => {
    for (const r of ROLES) { expect(r.required.length).toBeGreaterThan(0); expect(r.projectIdeas.length).toBeGreaterThan(0); }
  });
  it("generates targeted technical questions plus project, behavioral and HR questions", () => {
    const qs = generateQuestions(profile(), "Backend Developer", findRole("backend")!.required);
    expect(qs.filter((q) => q.category === "technical").length).toBeGreaterThanOrEqual(4);
    expect(qs.some((q) => q.text.includes("Inventory API"))).toBe(true);
    expect(qs.some((q) => q.category === "hr" && q.text.includes("Backend Developer"))).toBe(true);
  });
  it("heuristic evaluation rewards structure and metrics without inventing them", () => {
    const weak = heuristicEvaluate("Tell me about a project", "I did stuff.");
    const strong = heuristicEvaluate("Tell me about a project", "The situation was a slow checkout. I profiled the API and, because the DB was the bottleneck, I added an index and caching. As a result p95 latency dropped 40% for 20k daily users, and I learned to measure first. ".repeat(2));
    expect(strong.score).toBeGreaterThan(weak.score);
    expect(weak.improvements.join(" ")).toMatch(/Don't invent one/);
  });
});
