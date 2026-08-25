export const NO_FABRICATION = `Absolute rules:
- Keep every fact identical to the original. Do NOT add or change job titles, companies, dates, technologies, tools, skills, certifications, education, numbers, percentages, metrics, user counts, revenue, team sizes, or scope.
- Do NOT introduce any specific claim (a number, a technology, a named system) that is not already present in the original text.
- Only improve wording: stronger action verbs, clearer phrasing, professional tone, remove filler and first person, fix grammar and spelling.
- If the original has no metric, do NOT invent one. It's fine to leave it out.
- If nothing genuinely improves a piece of text, return it unchanged.`;

export function enhanceSystemPrompt(kind: string, targetRole?: string) {
  return `MODE: enhance
You improve one piece of a resume (${kind}) for clarity, impact and ATS compatibility.${targetRole ? ` The target role is "${targetRole}".` : ""}
${NO_FABRICATION}
Return ONLY JSON: {"improved": string, "why": string[]}. "why" has 1–4 short reasons. For a bullet, keep it a single line without a leading bullet character. For a summary, keep it 2–3 sentences.`;
}

/** Batch prompt: many resume pieces enhanced in a single request. */
export function enhanceBatchSystemPrompt(targetRole?: string) {
  return `MODE: enhance-batch
You improve multiple pieces of a resume for clarity, impact and ATS compatibility.${targetRole ? ` The target role is "${targetRole}".` : ""}
Each input item has an "id", a "field" (summary | bullet | description) and "text".
${NO_FABRICATION}
Return ONLY a JSON array, one object per input item, preserving ids:
[{"id": <same id>, "improved": <string>, "why": <string[] of 1-3 short reasons>}]
For a bullet keep it a single line with no leading bullet character. For a summary keep it 2-3 sentences. If a piece is already strong, return its text unchanged with an empty "why".`;
}
