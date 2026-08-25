import type { FullProfile } from "@/features/profile/readiness";
import type { ResumeData } from "@/features/resume/build";
import { resumeToPlainText } from "@/features/resume/build";
import { SKILLS, ACTION_VERBS } from "./skills-dictionary";

/* Pure, deterministic ATS analysis. No AI required. */

export interface ParsedJob {
  title: string;
  skills: string[];          // canonical skill names found in the JD
  requiredSkills: string[];  // subset flagged as required/must-have
  keywords: string[];        // other salient terms (capitalised phrases, nouns repeated)
  yearsRequired: number | null;
  degrees: string[];         // e.g. "Bachelor", "Master"
  certifications: string[];
}

export interface Recommendation {
  severity: "high" | "medium" | "low";
  area: "keywords" | "skills" | "experience" | "education" | "formatting" | "projects";
  message: string;
}

export interface AtsResult {
  score: number;
  breakdown: { keywordMatch: number; skillsMatch: number; experienceMatch: number; educationMatch: number; formatting: number; projectRelevance: number };
  matched: string[];
  missing: string[];
  partial: string[]; // in profile but not on this resume
  recommendations: Recommendation[];
  stats: { wordCount: number; bulletCount: number; measurableBullets: number; actionVerbBullets: number; yearsExperience: number };
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wordRe = (term: string) => new RegExp(`(^|[^A-Za-z0-9+#.])${esc(term)}(?=$|[^A-Za-z0-9+#])`, "i");

/** Canonical skills present in a text. */
export function findSkills(text: string): string[] {
  const found: string[] = [];
  for (const s of SKILLS) {
    // Single-letter names ("C", "R") only match via their longer aliases to avoid false positives.
    const terms = [s.name, ...(s.aliases ?? [])].filter((t) => t.length > 1);
    if (terms.some((t) => wordRe(t).test(text))) found.push(s.name);
  }
  return found;
}

export function parseJobDescription(text: string, titleHint = ""): ParsedJob {
  const clean = text.replace(/\r/g, "");
  const lower = clean.toLowerCase();
  const skills = findSkills(clean);

  // Required vs preferred: look at the sentence/line each skill appears in.
  const lines = clean.split(/\n|(?<=[.;])\s+/);
  const requiredSkills = skills.filter((s) => {
    const entry = SKILLS.find((e) => e.name === s)!;
    const terms = [entry.name, ...(entry.aliases ?? [])];
    return lines.some((l) => terms.some((t) => wordRe(t).test(l)) && /\b(required|must|mandatory|essential|strong|proficien|expert|minimum)\b/i.test(l))
      || !/\b(nice to have|preferred|plus|bonus|good to have|familiarity)\b/i.test(lines.find((l) => terms.some((t) => wordRe(t).test(l))) ?? "");
  });

  const years = [...lower.matchAll(/(\d{1,2})\s*\+?\s*(?:-|to)?\s*(\d{1,2})?\s*\+?\s*(?:years|yrs)/g)].map((m) => Number(m[1])).filter((n) => n > 0 && n < 30);
  const degrees = ["PhD", "Master", "Bachelor", "B.Tech", "B.E", "M.Tech", "MCA", "BCA", "MBA", "Diploma"].filter((d) => wordRe(d).test(clean) || (d === "Master" && /\bmaster'?s\b/i.test(clean)) || (d === "Bachelor" && /\bbachelor'?s\b/i.test(clean)));
  const certifications = [...clean.matchAll(/\b(AWS Certified[^.,\n]*|Azure [A-Z][^.,\n]*Certif[^.,\n]*|PMP|CISSP|CKA|CKAD|OCP|OCA|Scrum Master|CSM|Google Cloud Certified[^.,\n]*)/g)].map((m) => m[1].trim());

  // Keywords: capitalised multi-word phrases and frequent nouns not already skills, limited and de-duplicated.
  const stop = new Set(["the", "and", "with", "for", "you", "our", "your", "will", "this", "that", "are", "have", "who", "from", "team", "work", "role", "job", "experience", "years", "including", "ability", "strong", "skills", "knowledge", "about", "into", "over", "more", "than", "such", "well", "good", "new", "all", "any", "can", "per", "etc", "also", "but", "not", "using", "use", "we", "in", "on", "of", "to", "a", "an", "is", "be", "as", "at", "by", "or"]);
  const freq = new Map<string, number>();
  for (const w of lower.match(/[a-z][a-z+#.-]{2,}/g) ?? []) if (!stop.has(w)) freq.set(w, (freq.get(w) ?? 0) + 1);
  const skillLower = new Set(skills.map((s) => s.toLowerCase()));
  const keywords = [...freq.entries()].filter(([w, n]) => n >= 2 && !skillLower.has(w) && w.length > 3).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([w]) => w);

  const title = titleHint || (clean.match(/^(?:job title|position|role)\s*:\s*(.+)$/im)?.[1] ?? clean.split("\n").find((l) => l.trim().length > 3 && l.trim().length < 80)?.trim() ?? "");
  return { title, skills, requiredSkills, keywords, yearsRequired: years.length ? Math.min(...years) : null, degrees, certifications };
}

function yearsFromProfile(p: FullProfile): number {
  let months = 0;
  for (const e of p.sections.experiences) {
    if (e.enabled === false || !e.startDate) continue;
    const start = new Date(e.startDate as string).getTime();
    const end = e.current || !e.endDate ? Date.now() : new Date(e.endDate as string).getTime();
    if (end > start) months += (end - start) / (1000 * 60 * 60 * 24 * 30.44);
  }
  return Math.round((months / 12) * 10) / 10;
}

const pct = (n: number, d: number) => (d === 0 ? 100 : Math.round((n / d) * 100));

export function analyzeAts(resume: ResumeData, profile: FullProfile, job: ParsedJob): AtsResult {
  const text = resumeToPlainText(resume);
  const lowerText = text.toLowerCase();
  const resumeSkills = new Set(findSkills(text));
  const profileSkills = new Set([...findSkills(profile.sections.skills.map((s) => String(s.name)).join("\n")), ...findSkills(profile.sections.experiences.flatMap((e) => (e.technologies as string[]) ?? []).join("\n")), ...findSkills(profile.sections.projects.flatMap((e) => (e.technologies as string[]) ?? []).join("\n"))]);

  const matched = job.skills.filter((s) => resumeSkills.has(s));
  const partial = job.skills.filter((s) => !resumeSkills.has(s) && profileSkills.has(s));
  const missing = job.skills.filter((s) => !resumeSkills.has(s) && !profileSkills.has(s));
  const requiredMatched = job.requiredSkills.filter((s) => resumeSkills.has(s));

  const kwHits = job.keywords.filter((k) => lowerText.includes(k));
  const keywordMatch = job.keywords.length ? pct(kwHits.length, job.keywords.length) : pct(matched.length, job.skills.length);
  const skillsMatch = job.skills.length ? Math.round(0.7 * pct(requiredMatched.length, job.requiredSkills.length) + 0.3 * pct(matched.length, job.skills.length)) : 100;

  const years = yearsFromProfile(profile);
  const experienceMatch = job.yearsRequired === null ? (resume.sections.some((s) => s.key === "experiences") ? 100 : 60) : Math.min(100, Math.round((years / job.yearsRequired) * 100));

  const eduText = resume.sections.find((s) => s.key === "educations")?.items.map((i) => `${i.title} ${i.subtitle}`).join(" ") ?? "";
  const educationMatch = job.degrees.length === 0 ? 100 : job.degrees.some((d) => wordRe(d).test(eduText) || (d === "Bachelor" && /\b(B\.?Tech|B\.?E|B\.?Sc|BCA|Bachelor)/i.test(eduText)) || (d === "Master" && /\b(M\.?Tech|M\.?Sc|MCA|MBA|Master)/i.test(eduText))) ? 100 : eduText ? 50 : 0;

  // Projects relevance: share of JD skills that appear in any project.
  const projectText = resume.sections.find((s) => s.key === "projects")?.items.map((i) => `${i.title} ${i.description} ${i.bullets.join(" ")} ${i.tags.join(" ")}`).join("\n") ?? "";
  const projectSkills = new Set(findSkills(projectText));
  const projectRelevance = job.skills.length ? pct(job.skills.filter((s) => projectSkills.has(s)).length, job.skills.length) : projectText ? 100 : 50;

  // Formatting / structure
  const bullets = resume.sections.flatMap((s) => s.items.flatMap((i) => i.bullets));
  const measurable = bullets.filter((b) => /\d/.test(b)).length;
  const verbs = bullets.filter((b) => ACTION_VERBS.some((v) => b.toLowerCase().startsWith(v))).length;
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  const checks = [
    resume.name.length > 0,
    resume.contact.length >= 2,
    resume.sections.some((s) => s.key === "summary"),
    resume.sections.some((s) => s.key === "experiences" || s.key === "projects"),
    resume.sections.some((s) => s.key === "skills"),
    bullets.length >= 3,
    bullets.length === 0 || measurable / bullets.length >= 0.3,
    bullets.length === 0 || verbs / bullets.length >= 0.5,
    wordCount >= 150 && wordCount <= 1100,
  ];
  const formatting = pct(checks.filter(Boolean).length, checks.length);

  const breakdown = { keywordMatch, skillsMatch, experienceMatch, educationMatch, formatting, projectRelevance };
  const score = Math.round(keywordMatch * 0.2 + skillsMatch * 0.3 + experienceMatch * 0.15 + educationMatch * 0.1 + formatting * 0.15 + projectRelevance * 0.1);

  // Recommendations: honest, never suggest fabricating.
  const rec: Recommendation[] = [];
  for (const s of partial) rec.push({ severity: job.requiredSkills.includes(s) ? "high" : "medium", area: "skills", message: `Your profile has “${s}” but this resume doesn't show it. Include the skill or the item that uses it.` });
  for (const s of missing.slice(0, 8)) rec.push({ severity: job.requiredSkills.includes(s) ? "high" : "low", area: "skills", message: `The job mentions “${s}”, which isn't in your profile. If you have real experience with ${s}, add it to your profile; otherwise consider it a learning goal — don't add it just to match.` });
  if (job.yearsRequired !== null && years < job.yearsRequired) rec.push({ severity: "medium", area: "experience", message: `The job asks for ${job.yearsRequired}+ years; your listed experience totals about ${years}. Make sure internships and relevant projects are included, but don't inflate dates.` });
  if (job.degrees.length && educationMatch < 100) rec.push({ severity: "medium", area: "education", message: `The job mentions ${job.degrees.join("/")} education. Check your education section is complete and uses the degree's standard name.` });
  if (!resume.sections.some((s) => s.key === "summary")) rec.push({ severity: "medium", area: "formatting", message: "Add a 2–3 sentence summary that mirrors the job's language." });
  if (bullets.length < 3) rec.push({ severity: "high", area: "formatting", message: "Use bullet points for achievements under each experience or project — ATS and recruiters scan these first." });
  if (bullets.length && measurable / bullets.length < 0.3) rec.push({ severity: "medium", area: "formatting", message: "Fewer than a third of your bullets contain a number. Add real, measurable outcomes where you have them (users, %, time saved, revenue)." });
  if (bullets.length && verbs / bullets.length < 0.5) rec.push({ severity: "low", area: "formatting", message: "Start bullets with strong action verbs (built, reduced, led, delivered…)." });
  if (wordCount < 150) rec.push({ severity: "high", area: "formatting", message: "This resume is very short. Add detail to your experiences and projects." });
  if (wordCount > 1100) rec.push({ severity: "low", area: "formatting", message: "This resume is long. Trim older or less relevant items for this role." });
  if (projectRelevance < 50 && job.skills.length) rec.push({ severity: "low", area: "projects", message: "Few of the job's technologies appear in your projects. Highlight projects that used them, or list the technologies you actually used." });
  if (kwHits.length < job.keywords.length * 0.5 && job.keywords.length) rec.push({ severity: "low", area: "keywords", message: `Consider using the job's own phrasing where it's true for you: ${job.keywords.filter((k) => !kwHits.includes(k)).slice(0, 6).join(", ")}.` });

  const order = { high: 0, medium: 1, low: 2 };
  rec.sort((a, b) => order[a.severity] - order[b.severity]);

  return { score, breakdown, matched, missing, partial, recommendations: rec, stats: { wordCount, bulletCount: bullets.length, measurableBullets: measurable, actionVerbBullets: verbs, yearsExperience: years } };
}
