import { describe, it, expect } from "vitest";
import { buildSuggestions } from "@/features/jobs/suggest";
import { analyzeAts, parseJobDescription } from "@/features/ats/analyze";
import { buildResumeData } from "@/features/resume/build";
import { normalizeConfig } from "@/features/resume/schemas";
import { SECTION_KEYS } from "@/features/profile/sections";
import type { FullProfile } from "@/features/profile/readiness";

const JD = "Data Engineer. Required: Python, SQL and Spark. Nice to have: Airflow-like tools, AWS. 2+ years experience. Bachelor's degree. You will build ETL pipelines and collaborate with analysts to deliver data products.";

function profile(): FullProfile {
  return {
    basics: { id: "p", updatedAt: new Date(), firstName: "Dev", lastName: "K", headline: "Software Engineer", email: "d@k.io", phone: "1", city: "", country: "", summary: "Engineer who loves clean code.", objective: "", targetRoles: [], targetIndustries: [], interests: [] },
    sections: {
      ...(Object.fromEntries(SECTION_KEYS.map((k) => [k, []])) as unknown as FullProfile["sections"]),
      experiences: [{ id: "e1", title: "Engineer", company: "X", startDate: "2023-01-01T00:00:00Z", current: true, highlights: ["Built ETL pipelines processing 5TB/day"], technologies: ["Python", "SQL"], enabled: true }],
      skills: [{ id: "s1", name: "Python", enabled: true }, { id: "s2", name: "SQL", enabled: true }],
      educations: [{ id: "ed", institution: "U", degree: "B.Sc", field: "CS", enabled: true }],
    },
  };
}

describe("buildSuggestions", () => {
  it("orders skills to learn by required-first and never tells the user to add unowned skills", () => {
    const p = profile();
    const job = parseJobDescription(JD);
    const r = analyzeAts(buildResumeData(p, normalizeConfig({})), p, job);
    const s = buildSuggestions(p, job, r);
    expect(s.skillsToLearn[0]).toEqual({ name: "Spark", required: true });
    expect(s.skillsToLearn.map((x) => x.name)).toContain("AWS");
    expect(s.profileChanges.some((x) => x.includes("summary doesn't mention"))).toBe(true);
    expect(s.linkedinChanges.length).toBeGreaterThan(0);
    const all = [...s.resumeChanges, ...s.profileChanges, ...s.linkedinChanges].join(" ");
    expect(all).not.toMatch(/add Spark/i);
  });
});
