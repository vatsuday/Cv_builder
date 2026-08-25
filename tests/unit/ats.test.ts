import { describe, it, expect } from "vitest";
import { analyzeAts, findSkills, parseJobDescription } from "@/features/ats/analyze";
import { buildResumeData } from "@/features/resume/build";
import { normalizeConfig } from "@/features/resume/schemas";
import { SECTION_KEYS } from "@/features/profile/sections";
import type { FullProfile } from "@/features/profile/readiness";

const JD = `Senior Backend Developer
We are looking for a Backend Developer with 3+ years of experience.
Requirements: Strong Java and Spring Boot skills are required. Experience with PostgreSQL and REST APIs is a must.
Nice to have: Docker, Kubernetes, and Kafka. Familiarity with AWS is a plus.
Bachelor's degree in Computer Science or related field.
You will design scalable microservices and collaborate with product teams to deliver features.`;

function profile(overrides: Partial<FullProfile["basics"]> = {}, skills: string[] = ["Java", "Spring Boot", "PostgreSQL", "Docker"]): FullProfile {
  return {
    basics: { id: "p", updatedAt: new Date(), firstName: "Asha", lastName: "Verma", headline: "Backend Developer", email: "a@b.io", phone: "123", city: "", country: "", summary: "Backend developer building REST APIs and microservices with Java and Spring Boot for four years.", objective: "", targetRoles: [], targetIndustries: [], interests: [], ...overrides },
    sections: {
      ...(Object.fromEntries(SECTION_KEYS.map((k) => [k, []])) as unknown as FullProfile["sections"]),
      experiences: [{ id: "e1", title: "Backend Engineer", company: "Acme", startDate: "2021-01-01T00:00:00Z", current: true, highlights: ["Built REST APIs serving 2M requests/day", "Reduced query latency by 40% on PostgreSQL", "Led migration to Spring Boot 3"], technologies: ["Java", "Spring Boot", "PostgreSQL"], enabled: true }],
      projects: [{ id: "p1", name: "Order service", description: "Microservices with Java", highlights: [], technologies: ["Java", "Docker"], enabled: true }],
      educations: [{ id: "ed", institution: "NIT", degree: "B.Tech", field: "Computer Science", enabled: true }],
      skills: skills.map((n, i) => ({ id: `s${i}`, name: n, enabled: true })),
    },
  };
}

describe("findSkills", () => {
  it("matches whole words and aliases, case-insensitively", () => {
    expect(findSkills("Worked with reactjs, node and k8s; also Go and C++")).toEqual(expect.arrayContaining(["React", "Node.js", "Kubernetes", "Go", "C++"]));
    expect(findSkills("Javascript expert")).toContain("JavaScript");
    expect(findSkills("Managed a cargo fleet")).not.toContain("Go"); // no substring matches
    expect(findSkills("R&D department")).not.toContain("R");
  });
});

describe("parseJobDescription", () => {
  it("extracts title, skills, required vs preferred, years and degree", () => {
    const j = parseJobDescription(JD);
    expect(j.title).toBe("Senior Backend Developer");
    expect(j.skills).toEqual(expect.arrayContaining(["Java", "Spring Boot", "PostgreSQL", "REST", "Docker", "Kubernetes", "Kafka", "AWS"]));
    expect(j.requiredSkills).toEqual(expect.arrayContaining(["Java", "Spring Boot", "PostgreSQL"]));
    expect(j.requiredSkills).not.toContain("Kafka");
    expect(j.yearsRequired).toBe(3);
    expect(j.degrees).toContain("Bachelor");
  });
});

describe("analyzeAts", () => {
  it("scores a well-matched resume highly and separates matched/partial/missing honestly", () => {
    const p = profile();
    const r = analyzeAts(buildResumeData(p, normalizeConfig({})), p, parseJobDescription(JD));
    expect(r.score).toBeGreaterThanOrEqual(70);
    expect(r.matched).toEqual(expect.arrayContaining(["Java", "Spring Boot", "PostgreSQL", "Docker"]));
    expect(r.missing).toEqual(expect.arrayContaining(["Kubernetes", "Kafka", "AWS"]));
    expect(r.breakdown.educationMatch).toBe(100);
    expect(r.breakdown.experienceMatch).toBe(100);
    // Missing-skill advice must be conditional, never "add X"
    const missingRec = r.recommendations.find((x) => x.message.includes("Kafka"));
    expect(missingRec?.message).toMatch(/If you have real experience/);
  });

  it("flags skills that are in the profile but excluded from the resume as partial", () => {
    const p = profile();
    const cfg = normalizeConfig({ excludedItemIds: ["s3"], sections: [{ key: "projects", enabled: false }] }); // Docker only lives in skill s3 + project
    const r = analyzeAts(buildResumeData(p, cfg), p, parseJobDescription(JD));
    expect(r.partial).toContain("Docker");
    expect(r.recommendations.some((x) => x.message.includes("Docker") && x.message.includes("profile has"))).toBe(true);
  });

  it("penalises an empty resume and gives structural advice", () => {
    const p = profile({ summary: "" }, []);
    p.sections.experiences = [];
    p.sections.projects = [];
    const r = analyzeAts(buildResumeData(p, normalizeConfig({})), p, parseJobDescription(JD));
    expect(r.score).toBeLessThan(40);
    expect(r.recommendations.some((x) => x.area === "formatting" && x.severity === "high")).toBe(true);
  });
});
