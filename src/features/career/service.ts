import { z } from "zod";
import { db } from "@/lib/db";
import { notFound } from "@/lib/errors";
import { runAi, isMockProvider } from "@/lib/ai";
import { HONESTY_RULES } from "@/features/assistant/prompts";
import { getFullProfile } from "@/features/profile/service";
import type { ParsedJob } from "@/features/ats/analyze";
import { analyzeGap, type GapAnalysis } from "./analyze";
import { generateQuestions, heuristicEvaluate, type Evaluation, type Question } from "./interview";
import { findRole, ROLES } from "./roles";

export const targetSchema = z.object({
  roleId: z.string().trim().max(60).optional(),
  jobId: z.string().optional(),
}).refine((v) => v.roleId || v.jobId, { message: "Choose a target role or a saved job", path: ["roleId"] });
export type TargetInput = z.infer<typeof targetSchema>;

export const evaluateSchema = z.object({
  question: z.string().trim().min(5).max(500),
  answer: z.string().trim().min(1, "Write your answer first").max(4000, "Keep the answer under 4,000 characters"),
});

async function resolveTarget(userId: string, input: TargetInput) {
  if (input.jobId) {
    const job = await db.jobDescription.findFirst({ where: { id: input.jobId, userId }, select: { title: true, parsed: true } });
    if (!job) throw notFound("Job");
    const parsed = JSON.parse(job.parsed || "{}") as Partial<ParsedJob>;
    const required = parsed.requiredSkills ?? [];
    const preferred = (parsed.skills ?? []).filter((s) => !required.includes(s));
    const base = findRole(job.title);
    return { title: job.title, required, preferred, projectIdeas: base?.projectIdeas ?? ["Build a small project that uses the job's required skills and document it."], skills: [...required, ...preferred] };
  }
  const role = findRole(input.roleId ?? "");
  if (!role) throw notFound("Target role");
  return { ...role, skills: [...role.required, ...role.preferred] };
}

export async function gapForUser(userId: string, input: TargetInput): Promise<GapAnalysis> {
  const [profile, target] = await Promise.all([getFullProfile(userId), resolveTarget(userId, input)]);
  return analyzeGap(profile, target);
}

export async function questionsForUser(userId: string, input: TargetInput): Promise<{ role: string; questions: Question[] }> {
  const [profile, target] = await Promise.all([getFullProfile(userId), resolveTarget(userId, input)]);
  return { role: target.title, questions: generateQuestions(profile, target.title, target.skills) };
}

export async function evaluateAnswer(userId: string, question: string, answer: string): Promise<Evaluation> {
  const system = `MODE: interview-eval
You are an interview coach. Evaluate the candidate's answer to the question. ${HONESTY_RULES}
Return ONLY JSON: {"score": number 0-100, "strengths": string[], "improvements": string[]}. Improvements must be actionable and must not suggest inventing facts or numbers.`;
  const res = await runAi({ userId, feature: "interview", system, messages: [{ role: "user", content: `Question: ${question}\n\nAnswer: ${answer}` }] });
  try {
    const j = JSON.parse(res.text.match(/\{[\s\S]*\}/)?.[0] ?? "") as Partial<Evaluation>;
    if (typeof j.score === "number") return { score: Math.max(0, Math.min(100, Math.round(j.score))), strengths: (j.strengths ?? []).slice(0, 5), improvements: (j.improvements ?? []).slice(0, 5), offline: isMockProvider() };
  } catch { /* fall back */ }
  return { ...heuristicEvaluate(question, answer), offline: true };
}

export const roleOptions = ROLES.map((r) => ({ id: r.id, title: r.title, family: r.family }));
