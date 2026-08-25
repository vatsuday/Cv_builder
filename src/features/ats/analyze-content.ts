import { contentToText, type ResumeContent, type ResumeItem } from "@/features/resume/content";
import { findSkills, type ParsedJob } from "./job-parser";
import { ACTION_VERBS } from "./skills-dictionary";

/* Pure ATS analysis over structured resume content. Works without a job description;
   with one, adds a job-match block and folds it into the keyword/skills/experience areas. */

export type Area = "keywords" | "formatting" | "structure" | "skillsRelevance" | "experienceRelevance" | "readability" | "contactInfo";
export const AREA_LABELS: Record<Area, string> = { keywords: "Keyword Optimization", formatting: "Formatting", structure: "Structure", skillsRelevance: "Skills Relevance", experienceRelevance: "Experience Relevance", readability: "Readability", contactInfo: "Contact Information" };
const WEIGHTS: Record<Area, number> = { keywords: 20, formatting: 15, structure: 15, skillsRelevance: 15, experienceRelevance: 15, readability: 10, contactInfo: 10 };

export interface Issue { id: string; area: Area; severity: "high" | "medium" | "low"; message: string; sectionId?: string; itemId?: string; bulletIndex?: number; field?: "summary" | "bullet" | "description" }
export interface JobMatch { score: number; keywordMatch: number; skillsMatch: number; experienceMatch: number; responsibilitiesMatch: number; projectMatch: number; matched: string[]; missing: string[] }
export interface ContentAnalysis {
  score: number;
  breakdown: Record<Area, number>;
  good: string[];
  improve: string[];
  recommendations: string[];
  issues: Issue[];
  stats: { words: number; bullets: number; measurable: number; actionVerbs: number; weakPhrases: number; sections: number };
  jobMatch: JobMatch | null;
}

const WEAK = [/\b(responsible for|duties included|worked on|helped (with|to)|assisted (with|in)|was involved in|various|etc\.?|stuff|things|hard[- ]working|team player|go-getter|synerg)/i];
const PASSIVE = /\b(was|were|been|being)\s+\w+ed\b/i;
const FIRST_PERSON = /\b(I|me|my|mine)\b/;
const MISSPELL: [RegExp, string][] = [[/\bteh\b/i, "the"], [/\brecieve/i, "receive"], [/\bacheiv/i, "achiev"], [/\bseperat/i, "separat"], [/\boccured\b/i, "occurred"], [/\bdefinately\b/i, "definitely"], [/\bmanagment\b/i, "management"], [/\benviroment/i, "environment"], [/\bexperiance\b/i, "experience"], [/\bsucessful/i, "successful"], [/\bcomunicat/i, "communicat"], [/\bknowlege\b/i, "knowledge"]];
const pct = (n: number, d: number) => (d === 0 ? 0 : Math.round((n / d) * 100));
const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

function sectionOf(c: ResumeContent, type: string) { return c.sections.filter((s) => s.type === type); }

export function analyzeContent(c: ResumeContent, job: ParsedJob | null = null): ContentAnalysis {
  const text = contentToText(c);
  const lower = text.toLowerCase();
  const words = text.split(/\s+/).filter(Boolean).length;
  const issues: Issue[] = [];
  const good: string[] = [];
  const improve: string[] = [];
  let n = 0;
  const issue = (i: Omit<Issue, "id">) => issues.push({ id: `iss${++n}`, ...i });

  // ---- contact ----
  const h = c.header;
  const hasLink = h.links.length > 0;
  const contactChecks = [Boolean(h.name), Boolean(h.email && /@/.test(h.email)), Boolean(h.phone), Boolean(h.location || hasLink)];
  const contactInfo = pct(contactChecks.filter(Boolean).length, contactChecks.length);
  if (contactInfo === 100) good.push("Complete contact information"); else {
    if (!h.name) issue({ area: "contactInfo", severity: "high", message: "Your name wasn't found at the top of the resume." });
    if (!h.email) issue({ area: "contactInfo", severity: "high", message: "Add an email address — recruiters and ATS systems look for it in the header." });
    if (!h.phone) issue({ area: "contactInfo", severity: "medium", message: "Add a phone number to the header." });
    if (!h.location && !hasLink) issue({ area: "contactInfo", severity: "low", message: "Add your city/country or a LinkedIn link." });
  }

  // ---- structure ----
  const has = (t: string) => sectionOf(c, t).some((s) => s.text.trim() || s.items.length);
  const summary = sectionOf(c, "summary")[0];
  const experience = sectionOf(c, "experience").flatMap((s) => s.items);
  const projects = sectionOf(c, "projects").flatMap((s) => s.items);
  const structureChecks = [has("summary"), has("experience") || has("projects"), has("education"), has("skills"), c.sections.every((s) => s.type !== "custom") || c.sections.filter((s) => s.type === "custom").length <= 1, c.sections.length >= 4 && c.sections.length <= 9];
  const structure = pct(structureChecks.filter(Boolean).length, structureChecks.length);
  if (has("summary") && has("skills") && has("education") && (has("experience") || has("projects"))) good.push("Clear section structure with standard headings");
  if (!has("summary")) issue({ area: "structure", severity: "high", message: "Add a professional summary (2–3 lines) at the top.", field: "summary" });
  if (!has("experience") && !has("projects")) issue({ area: "structure", severity: "high", message: "Add an Experience or Projects section — ATS scoring depends on it." });
  if (!has("education")) issue({ area: "structure", severity: "medium", message: "Add an Education section." });
  if (!has("skills")) issue({ area: "structure", severity: "high", message: "Add a Skills section listing your genuine technical and professional skills." });
  const customs = c.sections.filter((s) => s.type === "custom");
  if (customs.length > 1) issue({ area: "structure", severity: "low", message: `Rename non-standard sections (${customs.map((s) => s.title).join(", ")}) to standard headings ATS systems recognise.` });

  // ---- bullets / formatting ----
  const allItems: { item: ResumeItem; sectionId: string; type: string }[] = c.sections.flatMap((s) => s.items.map((item) => ({ item, sectionId: s.id, type: s.type })));
  const bullets = allItems.flatMap(({ item, sectionId }) => item.bullets.map((b, i) => ({ b, sectionId, itemId: item.id, i })));
  const measurable = bullets.filter((x) => /\d/.test(x.b)).length;
  const actionVerbs = bullets.filter((x) => ACTION_VERBS.some((v) => x.b.trim().toLowerCase().startsWith(v))).length;
  const longBullets = bullets.filter((x) => x.b.split(/\s+/).length > 35);
  const shortBullets = bullets.filter((x) => x.b.split(/\s+/).length < 4);
  const expWithoutDates = experience.filter((e) => !e.dateRange);
  const emptyItems = allItems.filter(({ item, type }) => !item.title && !item.bullets.length && !item.description && !item.tags.length && type !== "skills");
  const fmtChecks = [bullets.length >= 3 || allItems.length === 0, longBullets.length === 0, shortBullets.length === 0, expWithoutDates.length === 0, emptyItems.length === 0, words >= 150 && words <= 1100];
  const formatting = pct(fmtChecks.filter(Boolean).length, fmtChecks.length);
  if (bullets.length >= 3 && longBullets.length === 0) good.push("Uses concise bullet points");
  if (experience.length && bullets.length < 3) issue({ area: "formatting", severity: "high", message: "Use bullet points under each role — long paragraphs are hard for ATS and recruiters to scan." });
  for (const x of longBullets.slice(0, 5)) issue({ area: "formatting", severity: "low", message: "This bullet is very long — split it or trim to one outcome.", sectionId: x.sectionId, itemId: x.itemId, bulletIndex: x.i, field: "bullet" });
  for (const e of expWithoutDates.slice(0, 5)) issue({ area: "formatting", severity: "medium", message: `Add dates to "${e.title || "this role"}" — ATS systems calculate experience from them.`, itemId: e.id });
  if (words < 150) issue({ area: "formatting", severity: "high", message: "The resume is very short. Add detail to your experience and projects." });
  if (words > 1100) issue({ area: "formatting", severity: "low", message: "The resume is long — trim older or less relevant content." });

  // ---- keywords / content quality ----
  const weak = bullets.filter((x) => WEAK.some((re) => re.test(x.b)));
  const verbCounts = new Map<string, number>();
  for (const x of bullets) { const v = x.b.trim().split(/\s+/)[0]?.toLowerCase(); if (v) verbCounts.set(v, (verbCounts.get(v) ?? 0) + 1); }
  const repeated = [...verbCounts.entries()].filter(([, cnt]) => cnt >= 4).map(([v]) => v);
  const misspellings = MISSPELL.filter(([re]) => re.test(text)).map(([, ok]) => ok);
  const kwChecks = [bullets.length === 0 || pct(actionVerbs, bullets.length) >= 60, bullets.length === 0 || pct(measurable, bullets.length) >= 30, weak.length === 0, repeated.length === 0, misspellings.length === 0];
  let keywords = pct(kwChecks.filter(Boolean).length, kwChecks.length);
  if (bullets.length && pct(actionVerbs, bullets.length) >= 60) good.push("Bullets start with strong action verbs");
  if (bullets.length && pct(measurable, bullets.length) >= 30) good.push("Achievements include measurable results");
  if (bullets.length && pct(actionVerbs, bullets.length) < 60) issue({ area: "keywords", severity: "medium", message: "Start more bullets with action verbs (built, led, reduced, delivered…)." });
  if (bullets.length && pct(measurable, bullets.length) < 30) issue({ area: "keywords", severity: "medium", message: "Fewer than a third of your bullets contain a number. Add real, measurable outcomes where you have them — never invent them." });
  for (const x of weak.slice(0, 6)) issue({ area: "keywords", severity: "medium", message: "Generic wording — say what you did and the outcome.", sectionId: x.sectionId, itemId: x.itemId, bulletIndex: x.i, field: "bullet" });
  if (repeated.length) issue({ area: "keywords", severity: "low", message: `The verb${repeated.length > 1 ? "s" : ""} "${repeated.join('", "')}" repeat${repeated.length > 1 ? "" : "s"} often — vary your action verbs.` });
  if (misspellings.length) issue({ area: "keywords", severity: "medium", message: `Possible spelling mistakes (expected: ${misspellings.join(", ")}).` });

  // ---- readability ----
  const sentences = text.split(/[.!?]\s+|\n/).filter((s) => s.trim().split(/\s+/).length >= 4);
  const avgLen = sentences.length ? sentences.reduce((a, s) => a + s.split(/\s+/).length, 0) / sentences.length : 0;
  const passive = bullets.filter((x) => PASSIVE.test(x.b)).length;
  const firstPerson = FIRST_PERSON.test(summary?.text ?? "") || bullets.some((x) => FIRST_PERSON.test(x.b));
  const summaryWords = (summary?.text ?? "").split(/\s+/).filter(Boolean).length;
  const readChecks = [avgLen <= 28, passive <= Math.max(1, bullets.length * 0.2), !firstPerson, !summary || (summaryWords >= 25 && summaryWords <= 90)];
  const readability = pct(readChecks.filter(Boolean).length, readChecks.length);
  if (readability === 100) good.push("Readable, professional tone");
  if (avgLen > 28) issue({ area: "readability", severity: "low", message: "Sentences are long on average — aim for under 25 words." });
  if (passive > Math.max(1, bullets.length * 0.2)) issue({ area: "readability", severity: "low", message: "Several bullets use passive voice — write them as actions you took." });
  if (firstPerson) issue({ area: "readability", severity: "medium", message: 'Avoid first person ("I", "my") — resumes use implied first person.', field: "summary" });
  if (summary && summaryWords < 25) issue({ area: "readability", severity: "medium", message: "The professional summary is too short — 2–3 sentences covering role, strengths and goal.", sectionId: summary.id, field: "summary" });
  if (summary && summaryWords > 90) issue({ area: "readability", severity: "low", message: "The summary is long — keep it to 3 sentences.", sectionId: summary.id, field: "summary" });

  // ---- skills relevance ----
  const skillTags = sectionOf(c, "skills").flatMap((s) => s.items.flatMap((i) => i.tags));
  const known = findSkills(skillTags.join("\n"));
  const bodyText = [...experience, ...projects].map((i) => `${i.description} ${i.bullets.join(" ")} ${i.tags.join(" ")}`).join("\n");
  const usedInBody = known.filter((s) => findSkills(bodyText).includes(s));
  const skillChecks = [skillTags.length >= 5, skillTags.length <= 40, known.length >= 3, known.length === 0 || pct(usedInBody.length, known.length) >= 40];
  let skillsRelevance = pct(skillChecks.filter(Boolean).length, skillChecks.length);
  if (skillTags.length >= 5 && known.length >= 3) good.push("Relevant, recognisable skills listed");
  if (skillTags.length < 5) issue({ area: "skillsRelevance", severity: "high", message: "List at least 5–10 skills you genuinely have (tools, languages, frameworks, methods)." });
  if (skillTags.length > 40) issue({ area: "skillsRelevance", severity: "low", message: "The skills list is very long — keep the ones relevant to your target role." });
  if (known.length && pct(usedInBody.length, known.length) < 40) issue({ area: "skillsRelevance", severity: "medium", message: `Skills listed but never shown in experience/projects: ${known.filter((s) => !usedInBody.includes(s)).slice(0, 6).join(", ")}. Mention where you used them.` });

  // ---- experience relevance ----
  const roleTitle = h.title.toLowerCase();
  const expTitles = experience.map((e) => e.title.toLowerCase());
  const titleAligned = !roleTitle || expTitles.some((t) => t.split(/\s+/).some((w) => w.length > 3 && roleTitle.includes(w)));
  const projWithTech = projects.filter((p) => p.tags.length || findSkills(p.description + " " + p.bullets.join(" ")).length);
  const expChecks = [experience.length > 0 || projects.length > 0, titleAligned, experience.every((e) => e.bullets.length > 0 || e.description), projects.length === 0 || pct(projWithTech.length, projects.length) >= 50, Boolean(h.title)];
  let experienceRelevance = pct(expChecks.filter(Boolean).length, expChecks.length);
  if (!h.title) issue({ area: "experienceRelevance", severity: "medium", message: "Add a professional title under your name (e.g. “Backend Developer”)." });
  if (!titleAligned) issue({ area: "experienceRelevance", severity: "low", message: "Your headline and your job titles don't obviously match — make sure the target role is reflected." });
  for (const e of experience.filter((x) => !x.bullets.length && !x.description).slice(0, 5)) issue({ area: "experienceRelevance", severity: "medium", message: `"${e.title || "This role"}" has no description — add 2–4 bullets on what you did and achieved.`, itemId: e.id });
  for (const p of projects.filter((x) => !x.tags.length && !findSkills(x.description + " " + x.bullets.join(" ")).length).slice(0, 4)) issue({ area: "experienceRelevance", severity: "low", message: `Project "${p.title}" doesn't mention its technologies.`, itemId: p.id, field: "description" });

  // ---- optional job match ----
  let jobMatch: JobMatch | null = null;
  if (job) {
    const resumeSkills = new Set(findSkills(text));
    const matched = job.skills.filter((s) => resumeSkills.has(s));
    const missing = job.skills.filter((s) => !resumeSkills.has(s));
    const reqMatched = job.requiredSkills.filter((s) => resumeSkills.has(s));
    const kwHits = job.keywords.filter((k) => lower.includes(k));
    const keywordMatch = job.keywords.length ? pct(kwHits.length, job.keywords.length) : pct(matched.length, job.skills.length || 1);
    const skillsMatch = job.skills.length ? Math.round(0.7 * pct(reqMatched.length, job.requiredSkills.length || 1) + 0.3 * pct(matched.length, job.skills.length)) : 100;
    const years = experience.reduce((a, e) => a + (e.dateRange.match(/\b(19|20)\d{2}\b/g)?.length ? 1 : 0), 0); // rough: count dated roles
    const experienceMatch = job.yearsRequired === null ? (experience.length ? 100 : 50) : clamp((years / Math.max(1, Math.min(job.yearsRequired, 5))) * 100);
    const respHits = job.keywords.filter((k) => bodyText.toLowerCase().includes(k));
    const responsibilitiesMatch = job.keywords.length ? pct(respHits.length, job.keywords.length) : 50;
    const projSkills = new Set(findSkills(projects.map((p) => `${p.description} ${p.bullets.join(" ")} ${p.tags.join(" ")}`).join("\n")));
    const projectMatch = job.skills.length ? pct(job.skills.filter((s) => projSkills.has(s)).length, job.skills.length) : 50;
    jobMatch = { score: Math.round(keywordMatch * 0.3 + skillsMatch * 0.35 + experienceMatch * 0.15 + responsibilitiesMatch * 0.1 + projectMatch * 0.1), keywordMatch, skillsMatch, experienceMatch, responsibilitiesMatch, projectMatch, matched, missing };
    keywords = Math.round(keywords * 0.5 + keywordMatch * 0.5);
    skillsRelevance = Math.round(skillsRelevance * 0.5 + skillsMatch * 0.5);
    experienceRelevance = Math.round(experienceRelevance * 0.6 + experienceMatch * 0.4);
    if (matched.length) good.push(`Matches ${matched.length} skills from the job description`);
    for (const s of missing.slice(0, 8)) issue({ area: "keywords", severity: job.requiredSkills.includes(s) ? "high" : "low", message: `The job mentions “${s}”, which isn't on your resume. Add it only if you genuinely have it.` });
  }

  const breakdown: Record<Area, number> = { keywords: clamp(keywords), formatting: clamp(formatting), structure: clamp(structure), skillsRelevance: clamp(skillsRelevance), experienceRelevance: clamp(experienceRelevance), readability: clamp(readability), contactInfo: clamp(contactInfo) };
  const score = clamp((Object.keys(WEIGHTS) as Area[]).reduce((a, k) => a + breakdown[k] * WEIGHTS[k], 0) / 100);

  const order = { high: 0, medium: 1, low: 2 };
  issues.sort((a, b) => order[a.severity] - order[b.severity]);
  const seen = new Set<string>();
  for (const i of issues) { const key = i.message.replace(/".*?"|“.*?”/g, "").slice(0, 60); if (!seen.has(key) && improve.length < 8) { seen.add(key); improve.push(i.message); } }
  const recommendations = [...new Set([
    ...(issues.some((i) => i.field === "summary" || (i.area === "structure" && /summary/.test(i.message))) ? ["Improve the professional summary"] : []),
    ...(issues.some((i) => i.area === "keywords" && i.field === "bullet") || (bullets.length && pct(measurable, bullets.length) < 30) ? ["Strengthen experience bullets with specific actions and real results"] : []),
    ...(issues.some((i) => i.itemId && projects.some((p) => p.id === i.itemId)) ? ["Improve project descriptions and list the technologies used"] : []),
    ...(issues.some((i) => i.area === "keywords" && !i.field) ? ["Improve keyword relevance for your target role"] : []),
    ...(issues.some((i) => i.area === "formatting" || i.area === "structure") ? ["Fix structure and formatting issues"] : []),
    ...(issues.some((i) => i.area === "contactInfo") ? ["Complete the contact information"] : []),
  ])];

  return { score, breakdown, good, improve, recommendations, issues, stats: { words, bullets: bullets.length, measurable, actionVerbs, weakPhrases: weak.length, sections: c.sections.length }, jobMatch };
}
