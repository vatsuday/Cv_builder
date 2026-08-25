import { describe, it, expect } from "vitest";
import { computeStats } from "@/features/applications/stats";
import { applicationSchema } from "@/features/applications/schemas";

describe("application stats", () => {
  it("computes month count, active, response/interview rates and offers", () => {
    const now = new Date("2026-08-25T00:00:00Z");
    const s = computeStats([
      { status: "saved", appliedAt: null, createdAt: "2026-08-20T00:00:00Z" },
      { status: "applied", appliedAt: "2026-08-10T00:00:00Z", createdAt: "2026-08-10T00:00:00Z" },
      { status: "interview", appliedAt: "2026-08-01T00:00:00Z", createdAt: "2026-08-01T00:00:00Z" },
      { status: "rejected", appliedAt: "2026-07-01T00:00:00Z", createdAt: "2026-07-01T00:00:00Z" },
      { status: "offer", appliedAt: "2026-06-01T00:00:00Z", createdAt: "2026-06-01T00:00:00Z" },
    ], now);
    expect(s.total).toBe(5);
    expect(s.thisMonth).toBe(2); // saved doesn't count
    expect(s.active).toBe(2);
    expect(s.responseRate).toBe(75); // 3 of 4 submitted got a response
    expect(s.interviewRate).toBe(50); // interview + offer
    expect(s.offers).toBe(1);
  });
  it("validates input and normalizes empty links/dates", () => {
    const v = applicationSchema.parse({ company: "Acme", role: "Dev", resumeId: "", appliedAt: "" });
    expect(v.resumeId).toBeNull();
    expect(v.appliedAt).toBeNull();
    expect(v.status).toBe("saved");
    expect(applicationSchema.safeParse({ company: "", role: "Dev" }).success).toBe(false);
    expect(applicationSchema.safeParse({ company: "A", role: "D", jobUrl: "nope" }).success).toBe(false);
  });
});
