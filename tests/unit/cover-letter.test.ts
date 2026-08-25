import { describe, it, expect } from "vitest";
import { mockCoverLetter } from "@/lib/ai/mock";
import { coverLetterSystemPrompt } from "@/features/cover-letter/prompts";
import { buildProfileContext } from "@/features/assistant/context";
import { SECTION_KEYS } from "@/features/profile/sections";
import type { FullProfile } from "@/features/profile/readiness";

function profile(): FullProfile {
  return {
    basics: { id: "p", updatedAt: new Date(), firstName: "Nikhil", lastName: "Rao", headline: "Backend Developer", email: "n@x.io", phone: "1", city: "", country: "", summary: "", objective: "", targetRoles: [], targetIndustries: [], interests: [] },
    sections: {
      ...(Object.fromEntries(SECTION_KEYS.map((k) => [k, []])) as unknown as FullProfile["sections"]),
      skills: [{ id: "1", name: "Java", enabled: true }, { id: "2", name: "Spring Boot", enabled: true }],
      experiences: [{ id: "e", title: "Software Engineer", company: "Acme", startDate: "2022-01-01T00:00:00Z", current: true, highlights: [], technologies: [], enabled: true }],
    },
  };
}

describe("cover letter (offline provider)", () => {
  it("uses only profile facts, addresses the role/company, and scales with length", () => {
    const ctx = buildProfileContext(profile());
    const sys = (len: "short" | "standard" | "detailed") => coverLetterSystemPrompt(ctx, "Backend Developer", "Globex", "We need Java and Kafka experts.", len);
    const short = mockCoverLetter({ model: "m", system: sys("short"), messages: [{ role: "user", content: "go" }], maxTokens: 10 });
    const detailed = mockCoverLetter({ model: "m", system: sys("detailed"), messages: [{ role: "user", content: "go" }], maxTokens: 10 });
    expect(short).toContain("Backend Developer position at Globex");
    expect(short).toContain("Java, Spring Boot");
    expect(short).toMatch(/Sincerely,\nNikhil Rao$/);
    expect(short).not.toMatch(/Kafka/); // never claims a skill the profile lacks
    expect(detailed.length).toBeGreaterThan(short.length);
    expect(detailed).toContain("Software Engineer at Acme");
    expect(sys("standard")).toMatch(/Never invent/);
  });
});
