import { describe, it, expect } from "vitest";
import { analyzeContent } from "@/features/ats/analyze-content";
import { parseJobDescription } from "@/features/ats/job-parser";
import { blankContent, type ResumeContent, newId } from "@/features/resume/content";

function strong(): ResumeContent {
  return {
    header: { name: "Asha Verma", title: "Backend Developer", email: "asha@example.com", phone: "+91 98765 43210", location: "Pune, India", links: ["linkedin.com/in/asha"] },
    sections: [
      { id: "s1", type: "summary", title: "Professional Summary", text: "Backend developer with three years of experience building reliable REST APIs with Java and Spring Boot. Focused on clean code, testing and measurable performance improvements.", items: [] },
      { id: "s2", type: "experience", title: "Experience", text: "", items: [
        { id: "e1", title: "Software Engineer", subtitle: "Acme Corp", location: "Pune", dateRange: "Jun 2022 – Present", description: "", bullets: ["Reduced API p95 latency by 35% by adding Redis caching", "Led migration of 12 services to Kubernetes", "Built a payments reconciliation job processing 2M records daily"], tags: ["Java", "Spring Boot"] },
      ] },
      { id: "s3", type: "education", title: "Education", text: "", items: [{ id: "ed", title: "B.Tech, Computer Science", subtitle: "IIT Bombay", location: "", dateRange: "2017 – 2021", description: "", bullets: [], tags: [] }] },
      { id: "s4", type: "projects", title: "Projects", text: "", items: [{ id: "p1", title: "Inventory Manager", subtitle: "", location: "", dateRange: "", description: "Inventory platform", bullets: ["Developed a Spring Boot REST API with role-based access"], tags: ["Java", "PostgreSQL"] }] },
      { id: "s5", type: "skills", title: "Skills", text: "", items: [{ id: "sk", title: "", subtitle: "", location: "", dateRange: "", description: "", bullets: [], tags: ["Java", "Spring Boot", "PostgreSQL", "Docker", "Redis", "Kafka", "Git"] }] },
    ],
  };
}

describe("analyzeContent", () => {
  it("scores a strong resume highly with the seven areas and good points", () => {
    const a = analyzeContent(strong());
    expect(a.score).toBeGreaterThanOrEqual(80);
    expect(Object.keys(a.breakdown)).toEqual(["keywords", "formatting", "structure", "skillsRelevance", "experienceRelevance", "readability", "contactInfo"]);
    expect(a.breakdown.contactInfo).toBe(100);
    expect(a.good.length).toBeGreaterThan(0);
  });

  it("flags a weak resume: missing summary/skills, weak wording, no metrics, first person", () => {
    const c = blankContent();
    c.header = { name: "Sam", title: "", email: "", phone: "", location: "", links: [] };
    c.sections = [
      { id: "s2", type: "experience", title: "Experience", text: "", items: [{ id: "e1", title: "Developer", subtitle: "Beta", location: "", dateRange: "", description: "", bullets: ["I was responsible for various tasks", "Worked on stuff"], tags: [] }] },
    ];
    const a = analyzeContent(c);
    expect(a.score).toBeLessThan(55);
    const msgs = a.issues.map((i) => i.message).join(" | ");
    expect(msgs).toMatch(/professional summary/i);
    expect(msgs).toMatch(/Skills section/i);
    expect(msgs).toMatch(/Generic wording|measurable|action verbs/i);
    expect(msgs).toMatch(/first person|dates/i);
    expect(a.issues.some((i) => i.field === "bullet" && i.itemId === "e1")).toBe(true); // anchored to the item
  });

  it("adds a job match block that never claims missing skills", () => {
    const job = parseJobDescription("Backend Developer. Required: Java, Spring Boot, PostgreSQL. Nice to have: Kubernetes, Kafka, AWS. 3+ years. Build microservices and collaborate with product.");
    const a = analyzeContent(strong(), job);
    expect(a.jobMatch).not.toBeNull();
    expect(a.jobMatch!.matched).toEqual(expect.arrayContaining(["Java", "Spring Boot", "PostgreSQL"]));
    expect(a.jobMatch!.missing).toContain("AWS");
    expect(a.issues.find((i) => i.message.includes("AWS"))?.message).toMatch(/only if you genuinely have it/);
  });

  it("never invents: analysis is read-only over content", () => {
    const c = strong();
    const before = JSON.stringify(c);
    analyzeContent(c);
    expect(JSON.stringify(c)).toBe(before);
    void newId;
  });
});
