import type { StatusId } from "./schemas";

/* Pure application statistics. */

export interface AppStats { total: number; thisMonth: number; active: number; responseRate: number; interviewRate: number; offers: number; byStatus: Record<StatusId, number> }

const RESPONDED: StatusId[] = ["screening", "interview", "technical", "offer", "rejected"];
const INTERVIEWED: StatusId[] = ["interview", "technical", "offer"];
const ACTIVE: StatusId[] = ["applied", "screening", "interview", "technical"];

export function computeStats(apps: { status: StatusId; appliedAt: string | Date | null; createdAt: string | Date }[], now = new Date()): AppStats {
  const byStatus = { saved: 0, applied: 0, screening: 0, interview: 0, technical: 0, offer: 0, rejected: 0, withdrawn: 0 } as Record<StatusId, number>;
  for (const a of apps) byStatus[a.status]++;
  const submitted = apps.filter((a) => a.status !== "saved");
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const thisMonth = submitted.filter((a) => new Date(a.appliedAt ?? a.createdAt) >= monthStart).length;
  const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
  return {
    total: apps.length,
    thisMonth,
    active: apps.filter((a) => ACTIVE.includes(a.status)).length,
    responseRate: pct(submitted.filter((a) => RESPONDED.includes(a.status)).length, submitted.length),
    interviewRate: pct(submitted.filter((a) => INTERVIEWED.includes(a.status)).length, submitted.length),
    offers: byStatus.offer,
    byStatus,
  };
}
