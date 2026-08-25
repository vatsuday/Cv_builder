import { describe, it, expect } from "vitest";
import { structureText } from "@/features/upload/structure";

const SAMPLE = `Priya Sharma
Backend Developer
priya.sharma@example.com | +91 98765 43210 | Pune, India | linkedin.com/in/priya | github.com/priya

PROFESSIONAL SUMMARY
Backend developer with 3 years of experience building reliable REST APIs with Java and Spring Boot. Comfortable owning features end to end.

WORK EXPERIENCE
Software Engineer | Acme Corp | Pune
Jun 2022 – Present
• Reduced API p95 latency by 35% by introducing Redis caching
• Led migration of 12 services to Kubernetes

Software Intern, Beta Labs
Jun 2021 - Aug 2021
- Built an internal dashboard used by 40 engineers

EDUCATION
B.Tech in Computer Science, IIT Bombay
2017 – 2021

PROJECTS
Inventory Manager
Inventory management platform with role-based access.
• Angular front end and Spring Boot REST API

SKILLS
Languages: Java, Python, SQL
Tools: Docker, Kafka, Git

CERTIFICATIONS
AWS Solutions Architect – Associate, Amazon, Mar 2023
`;

describe("structureText", () => {
  it("extracts the header", () => {
    const c = structureText(SAMPLE);
    expect(c.header.name).toBe("Priya Sharma");
    expect(c.header.title).toBe("Backend Developer");
    expect(c.header.email).toBe("priya.sharma@example.com");
    expect(c.header.phone).toContain("98765");
    expect(c.header.links.join(" ")).toContain("github.com/priya");
  });
  it("detects sections and items with dates, bullets and tags", () => {
    const c = structureText(SAMPLE);
    const types = c.sections.map((s) => s.type);
    expect(types).toEqual(["summary", "experience", "education", "projects", "skills", "certifications"]);
    const exp = c.sections[1];
    expect(exp.items).toHaveLength(2);
    expect(exp.items[0].title).toBe("Software Engineer");
    expect(exp.items[0].subtitle).toContain("Acme Corp");
    expect(exp.items[0].dateRange).toMatch(/Jun 2022/);
    expect(exp.items[0].bullets).toHaveLength(2);
    expect(exp.items[1].bullets[0]).toContain("dashboard");
    const skills = c.sections[4];
    expect(skills.items[0].tags).toEqual(expect.arrayContaining(["Java", "Python", "SQL", "Docker", "Kafka", "Git"]));
    expect(c.sections[0].text).toMatch(/^Backend developer with 3 years/);
  });
  it("never drops text it cannot classify", () => {
    const c = structureText("Just a paragraph of text without any headings that should still be kept somewhere.");
    expect(c.sections).toHaveLength(1);
    expect(c.sections[0].type).toBe("custom");
    expect(c.sections[0].text).toContain("kept somewhere");
  });
});
