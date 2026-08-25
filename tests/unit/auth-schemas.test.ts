import { describe, it, expect } from "vitest";
import { registerSchema } from "@/features/auth/schemas";

describe("registerSchema", () => {
  it("accepts a valid registration", () => {
    expect(registerSchema.safeParse({ name: "Priya Sharma", email: "priya@example.com", password: "secret123" }).success).toBe(true);
  });
  it("rejects weak passwords", () => {
    expect(registerSchema.safeParse({ name: "A B", email: "a@b.co", password: "short" }).success).toBe(false);
    expect(registerSchema.safeParse({ name: "A B", email: "a@b.co", password: "lettersonly" }).success).toBe(false);
  });
  it("rejects bad emails and trims", () => {
    expect(registerSchema.safeParse({ name: "A B", email: "nope", password: "secret123" }).success).toBe(false);
    const r = registerSchema.parse({ name: "  Ravi  ", email: " r@x.io ", password: "secret123" });
    expect(r.name).toBe("Ravi");
    expect(r.email).toBe("r@x.io");
  });
});
