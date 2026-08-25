import type { FullProfile } from "@/features/profile/readiness";
import { profileSkillSet } from "./analyze";

/* Deterministic interview question generation from the profile + target role. */

export interface Question { id: string; category: "technical" | "behavioral" | "hr" | "project"; text: string; hint: string }

const TECH: Record<string, string[]> = {
  Java: ["Explain how the JVM manages memory and when you'd tune the garbage collector.", "What's the difference between an interface and an abstract class in Java? When do you choose each?"],
  "Spring Boot": ["How does dependency injection work in Spring, and how do you test a service that depends on a repository?", "How would you secure a Spring Boot REST API?"],
  SQL: ["Given a slow query, walk me through how you'd find and fix the bottleneck.", "Explain the difference between INNER JOIN and LEFT JOIN with an example."],
  PostgreSQL: ["When would you add an index, and how would you verify it's being used?"],
  React: ["When does a React component re-render, and how do you prevent unnecessary renders?", "How do you manage server state versus UI state in a React app?"],
  TypeScript: ["What problems does TypeScript solve for a large codebase? Give an example of a type that caught a real bug."],
  "Node.js": ["How does the Node.js event loop handle a CPU-heavy task, and what would you do about it?"],
  Python: ["Explain list comprehensions versus generators and when memory matters."],
  Docker: ["What goes into a good Dockerfile for a production service? How do you keep images small?"],
  Kubernetes: ["Explain a Deployment, a Service and an Ingress, and how a request reaches your pod."],
  AWS: ["Design a simple, cost-aware deployment for a web app on AWS. What would you monitor?"],
  REST: ["How do you design a REST API for pagination, filtering and versioning?"],
  "Data Structures": ["When would you pick a hash map over a tree map? Discuss time complexity trade-offs."],
  "Machine Learning": ["How do you detect and handle overfitting? What metrics would you report and why?"],
  Git: ["Describe your branching workflow and how you resolve a messy merge conflict."],
  Kafka: ["What guarantees does Kafka give about ordering and delivery, and how do consumers scale?"],
  Microservices: ["What are the main costs of microservices, and when would you not use them?"],
  "CI/CD": ["What stages does a good pipeline have, and how do you keep it fast and trustworthy?"],
};

const BEHAVIORAL = [
  "Tell me about a time you disagreed with a teammate or lead. How did you handle it?",
  "Describe a mistake you made in a project and what you changed afterwards.",
  "Tell me about a time you had to learn something quickly to deliver.",
  "Describe a situation where requirements changed late. What did you do?",
  "Give an example of feedback you received that was hard to hear.",
];
const HR = [
  "Why are you interested in this role and our company?",
  "Where do you see yourself in three years?",
  "What are your salary expectations, and how did you arrive at them?",
  "Why are you leaving (or why did you leave) your current role?",
  "What kind of team environment helps you do your best work?",
];

export function generateQuestions(p: FullProfile, roleTitle: string, roleSkills: string[]): Question[] {
  const have = profileSkillSet(p);
  const relevant = roleSkills.filter((s) => have.has(s) && TECH[s]);
  const fallback = [...have].filter((s) => TECH[s] && !relevant.includes(s));
  const techSkills = [...relevant, ...fallback].slice(0, 6);
  const out: Question[] = [];
  let n = 0;
  for (const s of techSkills) for (const q of TECH[s].slice(0, 2)) out.push({ id: `t${++n}`, category: "technical", text: q, hint: `Relates to ${s}, which is on your profile. Be ready with a concrete example.` });
  if (out.length === 0) out.push({ id: "t0", category: "technical", text: `Walk me through the fundamentals you'd rely on as a ${roleTitle}.`, hint: "Add skills to your profile to get targeted technical questions." });

  const on = <T extends Record<string, unknown>>(xs: T[]) => xs.filter((x) => x.enabled !== false);
  for (const pr of on(p.sections.projects).slice(0, 3)) {
    const name = String(pr.name);
    const tech = ((pr.technologies as string[]) ?? []).slice(0, 3).join(", ");
    out.push({ id: `p-${name}`, category: "project", text: `Tell me about "${name}". What problem did it solve, and what was the hardest technical decision?`, hint: `Use STAR: situation, task, action, result. Mention ${tech || "the technologies you used"} and a real outcome.` });
    out.push({ id: `p2-${name}`, category: "project", text: `If you rebuilt "${name}" today, what would you change and why?`, hint: "Show judgement: trade-offs, testing, scalability, what you learned." });
  }
  for (const e of on(p.sections.experiences).slice(0, 2)) {
    out.push({ id: `e-${String(e.company)}`, category: "project", text: `At ${String(e.company)} as ${String(e.title)}, what was your most significant contribution?`, hint: "Quote a measurable result only if it's real; otherwise describe the concrete impact." });
  }
  BEHAVIORAL.forEach((q, i) => out.push({ id: `b${i}`, category: "behavioral", text: q, hint: "STAR format; end with what you learned." }));
  HR.forEach((q, i) => out.push({ id: `h${i}`, category: "hr", text: q.replace("this role", `the ${roleTitle} role`), hint: "Keep it honest and specific to the company." }));
  return out;
}

export interface Evaluation { score: number; strengths: string[]; improvements: string[]; offline?: boolean }

/** Heuristic evaluation used by the offline provider and as a fallback. Never invents content. */
export function heuristicEvaluate(question: string, answer: string): Evaluation {
  const words = answer.trim().split(/\s+/).filter(Boolean).length;
  const strengths: string[] = [];
  const improvements: string[] = [];
  let score = 40;
  if (words >= 60) { score += 15; strengths.push("Enough detail to follow your reasoning."); } else improvements.push("Too brief — aim for 60–200 words with one concrete example.");
  if (words > 300) { score -= 10; improvements.push("Long; tighten to the key decision and the result."); }
  if (/\d/.test(answer)) { score += 15; strengths.push("Includes a concrete number or metric."); } else improvements.push("Add a real number if you have one (users, %, time saved). Don't invent one.");
  if (/\b(situation|task|action|result|because|so that|which led|as a result)\b/i.test(answer)) { score += 15; strengths.push("Shows cause and effect (situation → action → result)."); } else improvements.push("Structure it: what was the situation, what did you do, what happened.");
  if (/\b(i|my)\b/i.test(answer)) { score += 10; strengths.push("Speaks to your own contribution."); } else improvements.push("Make your personal role clear — say what *you* did, not only what the team did.");
  if (/\b(learn|learned|learnt|would change|next time)\b/i.test(answer)) { score += 5; strengths.push("Reflects on learning."); }
  return { score: Math.max(0, Math.min(100, score)), strengths, improvements };
}
