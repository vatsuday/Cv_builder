import { describe, it, expect } from "vitest";
import { basicsSchema } from "@/features/profile/sections";
import { pickProvided } from "@/lib/utils";

describe("partial profile updates", () => {
  it("never resets fields that were not sent (regression: Zod defaults under .partial())", () => {
    const raw = { headline: "New headline" };
    const parsed = basicsSchema.partial().parse(raw);
    expect(parsed.firstName).toBe(""); // Zod fills the default…
    const input = pickProvided(raw, parsed);
    expect(input).toEqual({ headline: "New headline" }); // …but we only persist what was provided
  });
  it("still validates provided fields", () => {
    expect(() => basicsSchema.partial().parse({ email: "not-an-email" })).toThrow();
  });
});
