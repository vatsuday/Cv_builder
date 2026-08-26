import { describe, it, expect } from "vitest";
import { blankContent, type ResumeContent } from "@/features/resume/content";
import { defaultSearch, profileFromResume, rankJobs, roleTokens } from "@/features/jobs/matcher";
import { MOCK_JOBS, stripHtml } from "@/features/jobs/providers";

function backendResume(): ResumeContent {
  const c = blankContent();
  c.header.title = "Senior Backend Developer";
  c.sections.find((s) => s.type === "skills")!.items = [{ id: "sk", title: "", subtitle: "", location: "", dateRange: "", description: "", bullets: [], tags: ["Java", "Spring Boot", "PostgreSQL", "Docker", "Git"] }];
  return c;
}

describe("jobs matcher", () => {
  it("builds a profile from resume skills and target role", () => {
    const p = profileFromResume(backendResume(), "Backend Engineer");
    expect(p.role).toBe("Backend Engineer");
    expect(p.skills).toEqual(expect.arrayContaining(["Java", "Spring Boot", "PostgreSQL", "Docker"]));
  });

  it("strips seniority noise from the role for the default search", () => {
    expect(roleTokens("Senior Backend Developer II")).toEqual(["backend"]);
    expect(defaultSearch({ skills: ["Java"], role: "Senior Backend Developer" })).toBe("backend");
    expect(defaultSearch({ skills: ["Python"], role: "" })).toBe("Python");
    expect(defaultSearch({ skills: [], role: "" })).toBe("software");
  });

  it("ranks the backend job first and reports matched/missing skills", () => {
    const ranked = rankJobs(MOCK_JOBS, profileFromResume(backendResume()), new Set(["mock:2"]));
    expect(ranked[0].externalId).toBe("1");
    expect(ranked[0].score).toBeGreaterThan(ranked[ranked.length - 1].score);
    expect(ranked[0].matchedSkills).toEqual(expect.arrayContaining(["Java", "Spring Boot", "PostgreSQL", "Docker"]));
    expect(ranked[0].missingSkills).toEqual(expect.arrayContaining(["Kubernetes", "Kafka"]));
    expect(ranked[0].titleMatch).toBe(true);
    expect(ranked.find((j) => j.key === "mock:2")?.applied).toBe(true);
    expect(ranked.find((j) => j.key === "mock:1")?.applied).toBe(false);
  });

  it("keeps scores within 0–100 for an empty profile", () => {
    for (const j of rankJobs(MOCK_JOBS, { skills: [], role: "" }, new Set())) {
      expect(j.score).toBeGreaterThanOrEqual(0);
      expect(j.score).toBeLessThanOrEqual(100);
    }
  });
});

describe("stripHtml", () => {
  it("turns markup into readable text", () => {
    expect(stripHtml("<p>Hello&nbsp;<b>world</b></p><ul><li>one</li><li>two</li></ul><script>x()</script>")).toBe("Hello world\none\ntwo");
    // Arbeitnow ships escaped markup — must decode before stripping.
    expect(stripHtml("&lt;div class=&quot;intro&quot;&gt;&lt;p&gt;Escaped &amp; fine&lt;/p&gt;&lt;/div&gt;")).toBe("Escaped & fine");
  });
});
