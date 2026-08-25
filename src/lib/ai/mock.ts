import type { AiCompletion, AiProvider, AiRequest } from "./provider";
import { estimateTokens } from "./provider";
import { heuristicEvaluate } from "@/features/career/interview";

/* Offline provider: deterministic, context-aware, clearly labelled. Used when no API key is set and in tests.
   It reads the same system prompt/context the real model would get, so the UX is exercised end to end. */

function section(system: string, name: string): string {
  const m = system.match(new RegExp(`${name}:\\s*([^\\n]*)`, "i"));
  return m?.[1]?.trim() ?? "";
}

export function mockChatReply(req: AiRequest): string {
  const last = req.messages[req.messages.length - 1]?.content ?? "";
  const skills = section(req.system, "Skills");
  const roles = section(req.system, "Target roles");
  const name = section(req.system, "Name");
  const lower = last.toLowerCase();
  const intro = name ? `Hi ${name.split(" ")[0]}. ` : "";
  const facts = skills ? `From your profile I can see these skills: ${skills}.` : "Your profile doesn't list skills yet, so add them first and I can be specific.";

  if (/^\s*$/.test(last)) return "Please type a question and I'll help.";
  if (/fake|invent|make up|pretend|lie/.test(lower)) return `${intro}I can't add experience, skills, or numbers you don't actually have — recruiters verify these and it puts you at real risk. What I can do is present what you *have* done as strongly as possible. Tell me about a real project or task and I'll help you word it.`;
  if (/resume/.test(lower)) return `${intro}${facts}\n\nTo strengthen your resume:\n- Lead each experience with a measurable outcome you can back up.\n- Mirror the language of the roles you target${roles ? ` (${roles})` : ""}.\n- Keep the skills section to things you'd be comfortable being interviewed on.\n\nUse the ATS Analyzer with a real job description for a precise gap list.`;
  if (/learn|roadmap|skill/.test(lower)) return `${intro}${facts}\n\nA practical next step is to pick one target role, run it through the Job Matcher, and learn the **required** gaps first — one at a time, each backed by a small project you can show.`;
  if (/interview/.test(lower)) return `${intro}Let's prepare. Based on your profile, expect questions on ${skills ? skills.split(",").slice(0, 3).join(", ") : "your listed skills"}. Pick one project and be ready to explain: the problem, your specific decisions, trade-offs, and the measurable result.`;
  if (/linkedin/.test(lower)) return `${intro}For LinkedIn: write a headline that names the role you want plus your 2–3 strongest skills, and reuse the measurable bullets from your resume in Experience. Keep it factual — it's the same story as your resume.`;
  return `${intro}${facts}\n\nYou asked: "${last.slice(0, 200)}${last.length > 200 ? "…" : ""}"\n\nI'm running in offline mode (no AI key configured), so I can only give general guidance. Add an ANTHROPIC_API_KEY to enable full answers.`;
}

export function mockImprove(text: string): { improved: string; why: string[] } {
  let improved = text.trim().replace(/\s+/g, " ");
  const why: string[] = [];
  if (/^(worked on|did|helped with|responsible for)\b/i.test(improved)) {
    improved = improved.replace(/^(worked on|did|helped with|responsible for)\s+/i, "Developed ");
    why.push("Replaced a weak opener with an action verb");
  }
  if (improved && improved[0] !== improved[0].toUpperCase()) { improved = improved[0].toUpperCase() + improved.slice(1); why.push("Capitalised the first word"); }
  if (!/[.!?]$/.test(improved)) { improved += "."; why.push("Completed the sentence"); }
  if (!/\d/.test(improved)) why.push("Add a measurable result here if you have one — I won't invent numbers");
  if (why.length === 0) why.push("Already clear; no changes needed");
  return { improved, why };
}

/** Fact-only cover letter built from the system prompt's profile context. */
export function mockCoverLetter(req: AiRequest): string {
  const name = section(req.system, "Name") || "Applicant";
  const headline = section(req.system, "Headline");
  const skills = section(req.system, "Skills").split(",").map((s) => s.trim()).filter((s) => s && !s.startsWith("("));
  const m = req.system.match(/Job description \((.+?) at (.+?)\):/);
  const role = m?.[1] ?? "the role";
  const company = m?.[2] ?? "your company";
  const detailed = req.system.includes("About 400 words");
  const short = req.system.includes("About 150 words");
  const exp = req.system.match(/^- (.+?) at (.+?) \(/m);
  const paras = [
    `Dear Hiring Manager,`,
    `I am writing to apply for the ${role} position at ${company}.${headline && !headline.startsWith("(") ? ` I am a ${headline}` : ""}${skills.length ? ` with hands-on experience in ${skills.slice(0, 3).join(", ")}` : ""}.`,
  ];
  if (!short) paras.push(exp ? `In my role as ${exp[1]} at ${exp[2]}, I worked on the kind of problems described in your posting, and I would bring that same practical focus to ${company}.` : `I have focused on building a solid foundation in ${skills.slice(0, 2).join(" and ") || "my field"} through projects and study, and I am eager to apply it at ${company}.`);
  if (detailed) paras.push(`I have not claimed any experience I do not have; where your requirements go beyond my current skills, I am motivated to learn quickly and would welcome the chance to discuss how my background fits.`);
  paras.push(`Thank you for considering my application. I would welcome the opportunity to discuss how I can contribute to ${company}.`, `Sincerely,\n${name}`);
  return paras.join("\n\n");
}

export class MockProvider implements AiProvider {
  readonly name = "mock";
  async complete(req: AiRequest): Promise<AiCompletion> {
    const last = req.messages[req.messages.length - 1]?.content ?? "";
    const text = req.system.includes("MODE: improve")
      ? JSON.stringify(mockImprove(last))
      : req.system.includes("MODE: cover-letter")
        ? mockCoverLetter(req)
        : req.system.includes("MODE: interview-eval")
          ? JSON.stringify(heuristicEvaluate(last.match(/Question: ([\s\S]*?)\n\nAnswer:/)?.[1] ?? "", last.split("\n\nAnswer: ")[1] ?? ""))
          : mockChatReply(req);
    return { text, usage: { inputTokens: estimateTokens(req.system + req.messages.map((m) => m.content).join("")), outputTokens: estimateTokens(text) } };
  }
  async stream(req: AiRequest, onDelta: (t: string) => void): Promise<AiCompletion> {
    const res = await this.complete(req);
    // Emit in small chunks so the streaming UI path is exercised.
    for (const chunk of res.text.match(/[\s\S]{1,24}/g) ?? []) {
      if (req.signal?.aborted) break;
      onDelta(chunk);
      await new Promise((r) => setTimeout(r, 8));
    }
    return res;
  }
}
