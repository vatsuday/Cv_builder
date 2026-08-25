import { describe, it, expect } from "vitest";
import { computeReadiness, type FullProfile } from "@/features/profile/service";
import { SECTION_KEYS } from "@/features/profile/sections";

function empty(): FullProfile {
  return {
    basics: { id: "p1", updatedAt: new Date(), firstName: "", lastName: "", headline: "", email: "", phone: "", city: "", country: "", summary: "", objective: "", targetRoles: [], targetIndustries: [], interests: [] },
    sections: Object.fromEntries(SECTION_KEYS.map((k) => [k, []])) as unknown as FullProfile["sections"],
  };
}

describe("computeReadiness", () => {
  it("is 0 for an empty profile and lists top actions", () => {
    const r = computeReadiness(empty());
    expect(r.score).toBe(0);
    expect(r.next.length).toBe(5);
    expect(r.next[0].weight).toBeGreaterThanOrEqual(r.next[4].weight);
  });

  it("ignores disabled items and rewards measurable highlights", () => {
    const p = empty();
    p.sections.experiences = [{ id: "e1", enabled: false, highlights: ["Cut latency by 40%"], technologies: [] }];
    let r = computeReadiness(p);
    expect(r.checks.find((c) => c.key === "experience")?.done).toBe(false);
    p.sections.experiences[0].enabled = true;
    r = computeReadiness(p);
    expect(r.checks.find((c) => c.key === "experience")?.done).toBe(true);
    expect(r.checks.find((c) => c.key === "measurable")?.done).toBe(true);
  });

  it("reaches 100 with a complete profile", () => {
    const p = empty();
    Object.assign(p.basics, { firstName: "Priya", headline: "Backend Developer", email: "p@x.io", phone: "+91 99999 99999", summary: "x".repeat(80), targetRoles: ["Backend Developer"] });
    p.sections.educations = [{ id: "1" }];
    p.sections.experiences = [{ id: "1", highlights: ["Served 10k users"], technologies: [] }];
    p.sections.projects = [{ id: "1", technologies: ["Java"] }, { id: "2", technologies: ["React"] }];
    p.sections.skills = Array.from({ length: 5 }, (_, i) => ({ id: String(i) }));
    p.sections.socialLinks = [{ id: "1", platform: "github" }];
    p.sections.certifications = [{ id: "1" }];
    expect(computeReadiness(p).score).toBe(100);
  });
});
