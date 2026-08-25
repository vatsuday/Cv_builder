export const NO_FABRICATION = `Absolute rules:
- Keep every fact identical to the original. Do NOT add or change job titles, companies, dates, technologies, tools, skills, certifications, education, numbers, percentages, metrics, user counts, revenue, team sizes, or scope.
- Do NOT introduce any specific claim (a number, a technology, a named system) that is not already present in the original text.
- Only improve wording: stronger action verbs, clearer phrasing, professional tone, remove filler and first person, fix grammar and spelling.
- If the original has no metric, do NOT invent one. It's fine to leave it out.
- If nothing genuinely improves the text, return it unchanged.`;

export function enhanceSystemPrompt(kind: string, targetRole?: string) {
  return `MODE: enhance
You improve one piece of a resume (${kind}) for clarity, impact and ATS compatibility.${targetRole ? ` The target role is "${targetRole}" — you may align tone and (only if already true) emphasise relevant wording, without inventing anything.` : ""}
${NO_FABRICATION}
Return ONLY JSON: {"improved": string, "why": string[]}. "why" has 1–4 short reasons. For a bullet, keep it a single line without a leading bullet character. For a summary, keep it 2–3 sentences.`;
}
