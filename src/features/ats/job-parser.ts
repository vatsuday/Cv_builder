import { SKILLS } from "./skills-dictionary";

/* Job-description parsing + skill detection. Pure, deterministic, no AI. */

export interface ParsedJob {
  title: string;
  skills: string[];
  requiredSkills: string[];
  keywords: string[];
  yearsRequired: number | null;
  degrees: string[];
  certifications: string[];
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wordRe = (term: string) => new RegExp(`(^|[^A-Za-z0-9+#.])${esc(term)}(?=$|[^A-Za-z0-9+#])`, "i");

/** Canonical skills present in a text (single-letter names match only via longer aliases). */
export function findSkills(text: string): string[] {
  const found: string[] = [];
  for (const s of SKILLS) {
    const terms = [s.name, ...(s.aliases ?? [])].filter((t) => t.length > 1);
    if (terms.some((t) => wordRe(t).test(text))) found.push(s.name);
  }
  return found;
}

export function parseJobDescription(text: string, titleHint = ""): ParsedJob {
  const clean = text.replace(/\r/g, "");
  const lower = clean.toLowerCase();
  const skills = findSkills(clean);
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

  const stop = new Set(["the", "and", "with", "for", "you", "our", "your", "will", "this", "that", "are", "have", "who", "from", "team", "work", "role", "job", "experience", "years", "including", "ability", "strong", "skills", "knowledge", "about", "into", "over", "more", "than", "such", "well", "good", "new", "all", "any", "can", "per", "etc", "also", "but", "not", "using", "use", "we", "in", "on", "of", "to", "a", "an", "is", "be", "as", "at", "by", "or"]);
  const freq = new Map<string, number>();
  for (const w of lower.match(/[a-z][a-z+#.-]{2,}/g) ?? []) if (!stop.has(w)) freq.set(w, (freq.get(w) ?? 0) + 1);
  const skillLower = new Set(skills.map((s) => s.toLowerCase()));
  const keywords = [...freq.entries()].filter(([w, c]) => c >= 2 && !skillLower.has(w) && w.length > 3).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([w]) => w);

  const title = titleHint || (clean.match(/^(?:job title|position|role)\s*:\s*(.+)$/im)?.[1] ?? clean.split("\n").find((l) => l.trim().length > 3 && l.trim().length < 80)?.trim() ?? "");
  return { title, skills, requiredSkills, keywords, yearsRequired: years.length ? Math.min(...years) : null, degrees, certifications };
}
