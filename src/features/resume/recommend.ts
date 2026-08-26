import type { ResumeContent } from "./content";
import type { TemplateId } from "./schemas";

/* Pure heuristic: pick a starting template from the target role (or the resume's own
   headline as fallback). Suggestions only — never applied automatically. */

const RULES: { pattern: RegExp; id: TemplateId; reason: string }[] = [
  { pattern: /\b(cto|cio|ceo|vp|vice president|director|head of|principal|chief)\b/i, id: "leadership", reason: "leadership titles read best employer-first with strong hierarchy" },
  { pattern: /\b(intern|internship|graduate|student|fresher|entry[- ]?level)\b/i, id: "fresh-graduate", reason: "education and projects lead when experience is short" },
  { pattern: /\b(developer|engineer|programmer|devops|sre|full[- ]?stack|frontend|backend|software|data scien|machine learning|ml|ai)\b/i, id: "software-engineer", reason: "the skills sidebar puts your stack where tech recruiters look first" },
  { pattern: /\b(finance|accountant|auditor|banking|investment|actuary)\b/i, id: "finance", reason: "the date-gutter grid is the standard in finance" },
  { pattern: /\b(legal|lawyer|attorney|counsel|compliance)\b/i, id: "corporate", reason: "conservative industries expect a formal serif layout" },
  { pattern: /\b(professor|researcher|phd|academic|lecturer|scientist|teacher)\b/i, id: "academic", reason: "education-first with date gutters is the academic convention" },
  { pattern: /\b(marketing|brand|growth|content|social media)\b/i, id: "marketing", reason: "the skills sidebar shows your toolkit at a glance" },
  { pattern: /\b(designer|creative|artist|illustrator|ux|ui\b)\b/i, id: "minimalist", reason: "design-aware but still fully ATS-safe" },
  { pattern: /\b(senior|lead|staff|manager)\b/i, id: "ats-executive", reason: "senior roles benefit from a refined, hierarchy-first layout" },
  { pattern: /\b(product manager|product owner|operations|consultant|analyst|founder)\b/i, id: "startup", reason: "skills right after the summary suits generalist roles" },
];

export function recommendTemplate(targetRole: string, content?: ResumeContent): { id: TemplateId; reason: string } {
  const haystack = [targetRole, content?.header.title ?? ""].join(" ").trim();
  for (const r of RULES) if (r.pattern.test(haystack)) return { id: r.id, reason: r.reason };
  return { id: "ats-professional", reason: "the safest all-round choice for automated screening" };
}
