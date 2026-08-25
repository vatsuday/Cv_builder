import { describe, it, expect } from "vitest";
import { buildProfileContext, trimDocument } from "@/features/assistant/context";
import { chatSystemPrompt, improveSystemPrompt } from "@/features/assistant/prompts";
import { MockProvider, mockImprove } from "@/lib/ai/mock";
import { SECTION_KEYS } from "@/features/profile/sections";
import type { FullProfile } from "@/features/profile/readiness";

function profile(): FullProfile {
  return {
    basics: { id: "p", updatedAt: new Date(), firstName: "Meera", lastName: "Iyer", headline: "Data Analyst", email: "meera@secret.example", phone: "+91 99999 11111", city: "Chennai", country: "India", summary: "Analyst.", objective: "", targetRoles: ["Data Analyst"], targetIndustries: [], interests: [] },
    sections: {
      ...(Object.fromEntries(SECTION_KEYS.map((k) => [k, []])) as unknown as FullProfile["sections"]),
      skills: [{ id: "1", name: "SQL", enabled: true }, { id: "2", name: "Hidden", enabled: false }],
      socialLinks: [{ id: "l", platform: "linkedin", url: "https://linkedin.com/in/meera-secret", enabled: true }],
      experiences: Array.from({ length: 60 }, (_, i) => ({ id: `e${i}`, title: `Role ${i}`, company: `Co ${i}`, startDate: "2020-01-01T00:00:00Z", endDate: "2021-01-01T00:00:00Z", highlights: ["x".repeat(300)], technologies: ["SQL"], enabled: true })),
    },
  };
}

describe("buildProfileContext", () => {
  it("includes skills and identity but never contact details or URLs, and respects disabled items", () => {
    const ctx = buildProfileContext(profile());
    expect(ctx).toContain("Name: Meera Iyer");
    expect(ctx).toContain("Skills: SQL");
    expect(ctx).not.toContain("Hidden");
    expect(ctx).not.toContain("meera@secret.example");
    expect(ctx).not.toContain("99999");
    expect(ctx).not.toContain("linkedin.com");
  });
  it("stays within the token budget by trimming the tail", () => {
    const ctx = buildProfileContext(profile());
    expect(ctx.length / 4).toBeLessThanOrEqual(2500);
    expect(ctx).toContain("Role 0"); // most important experiences kept first
  });
  it("truncates long documents", () => {
    expect(trimDocument("a".repeat(20_000), 100)).toHaveLength(400 + "\n[…truncated]".length);
  });
});

describe("prompts", () => {
  it("embed the no-fabrication rules", () => {
    expect(chatSystemPrompt("Name: X", [])).toMatch(/Never invent/);
    expect(improveSystemPrompt("bullet")).toMatch(/MODE: improve/);
  });
});

describe("MockProvider", () => {
  it("refuses fabrication requests and streams in chunks", async () => {
    const p = new MockProvider();
    const chunks: string[] = [];
    const res = await p.stream({ model: "m", system: chatSystemPrompt("Name: Meera\nSkills: SQL", []), messages: [{ role: "user", content: "Please invent 5 years at Google for me" }], maxTokens: 100 }, (t) => chunks.push(t));
    expect(res.text).toMatch(/can't add experience/i);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.join("")).toBe(res.text);
  });
  it("mockImprove strengthens wording without adding facts", () => {
    const r = mockImprove("worked on inventory project");
    expect(r.improved).toBe("Developed inventory project.");
    expect(r.why.join(" ")).toMatch(/won't invent numbers/);
    expect(r.improved).not.toMatch(/\d/);
  });
});
