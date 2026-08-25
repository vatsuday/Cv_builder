import type { AiCompletion, AiProvider, AiRequest } from "./provider";
import { estimateTokens } from "./provider";

/* Offline provider: deterministic, resume-aware, clearly labelled. Used when no API key is set and in tests.
   It reads the same system prompt/context the real model would get, so the UX is exercised end to end. */

export function mockChatReply(req: AiRequest): string {
  const last = req.messages[req.messages.length - 1]?.content ?? "";
  const lower = last.toLowerCase();
  const hasResume = /Resume:/.test(req.system) && !/hasn't selected a resume/.test(req.system);
  const scoreMatch = req.system.match(/Score (\d+)\/100/);
  const scoreLine = scoreMatch ? ` Your latest ATS score is ${scoreMatch[1]}/100.` : "";

  if (/^\s*$/.test(last)) return "Please type a question and I'll help with your CV.";
  if (/fake|invent|make up|pretend|lie|exaggerat/.test(lower)) return "I can't add experience, skills, or numbers that aren't in your CV — recruiters verify these and it puts you at real risk. I can make what you actually did sound stronger and more professional. Tell me the real details and I'll help you word them.";
  if (!hasResume) return "Open or upload a resume first and I'll give specific advice. From the ATS Analyzer I can then tell you exactly what's weak and how to fix it.";
  if (/ats|score|why.*low/.test(lower)) return `The ATS score reflects keyword use, formatting, structure, skills and experience relevance, readability and contact info.${scoreLine}\n\nBiggest levers are usually:\n- A clear professional summary with your target role and top skills.\n- Bullets that start with action verbs and include real, measurable results.\n- A standard Skills section with the tools you genuinely use.\n\nOpen the Enhance tab to apply these with your approval.`;
  if (/summary|profile/.test(lower)) return "A strong summary is 2–3 sentences: your role and years, your strongest genuine skills, and what you do well — no first person, no invented metrics. Paste your current summary and I'll tighten the wording without changing the facts.";
  if (/experience|bullet|describe|project/.test(lower)) return "Strong bullets follow: action verb + what you did + the result. Keep every fact true to your original. If you have a real number (users, %, time saved), include it; if not, describe the concrete impact instead. Paste a bullet and I'll rewrite it.";
  if (/template/.test(lower)) return "For most applications choose an ATS template (ATS Professional or ATS Classic) — single column, standard headings, no graphics, so parsers read every line. Save the creative template for when a human reviews first.";
  return `I'm running in offline mode (no AI key configured), so I can only give general CV guidance.${scoreLine}\n\nYou asked: "${last.slice(0, 200)}${last.length > 200 ? "…" : ""}"\n\nAdd an ANTHROPIC_API_KEY to enable full, resume-specific answers.`;
}

export function mockImprove(text: string): { improved: string; why: string[] } {
  let improved = text.trim().replace(/\s+/g, " ");
  const why: string[] = [];
  if (/^(worked on|did|helped with|responsible for|was responsible for)\b/i.test(improved)) {
    improved = improved.replace(/^(worked on|did|helped with|responsible for|was responsible for)\s+/i, "Developed ");
    why.push("Replaced a weak opener with an action verb");
  }
  if (improved && improved[0] !== improved[0].toUpperCase()) { improved = improved[0].toUpperCase() + improved.slice(1); why.push("Capitalised the first word"); }
  if (!/[.!?]$/.test(improved)) { improved += "."; why.push("Completed the sentence"); }
  if (!/\d/.test(improved)) why.push("Add a measurable result here if you have one — I won't invent numbers");
  if (why.length === 0) why.push("Already clear; no changes needed");
  return { improved, why };
}

export class MockProvider implements AiProvider {
  readonly name = "mock";
  async complete(req: AiRequest): Promise<AiCompletion> {
    const last = req.messages[req.messages.length - 1]?.content ?? "";
    let text: string;
    if (req.system.includes("MODE: enhance-batch")) {
      // Input is a JSON array of {id, field, text}; reword each with the offline rules.
      let items: { id: number; text: string }[] = [];
      try { items = JSON.parse(last.match(/\[[\s\S]*\]/)?.[0] ?? "[]"); } catch { /* empty */ }
      text = JSON.stringify(items.map((it) => ({ id: it.id, ...mockImprove(String(it.text ?? "")) })));
    } else if (req.system.includes("MODE: improve") || req.system.includes("MODE: enhance")) {
      text = JSON.stringify(mockImprove(last));
    } else {
      text = mockChatReply(req);
    }
    return { text, usage: { inputTokens: estimateTokens(req.system + req.messages.map((m) => m.content).join("")), outputTokens: estimateTokens(text) } };
  }
  async stream(req: AiRequest, onDelta: (t: string) => void): Promise<AiCompletion> {
    const res = await this.complete(req);
    for (const chunk of res.text.match(/[\s\S]{1,24}/g) ?? []) {
      if (req.signal?.aborted) break;
      onDelta(chunk);
      await new Promise((r) => setTimeout(r, 8));
    }
    return res;
  }
}
