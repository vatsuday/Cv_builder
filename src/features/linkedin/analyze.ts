import type { FullProfile } from "@/features/profile/readiness";
import { findSkills } from "@/features/ats/analyze";
import type { LinkedinAnalysis, LinkedinCheck, LinkedinInput } from "./schemas";

/* Pure LinkedIn analysis: what the user pasted from LinkedIn + their master profile. */

export function analyzeLinkedin(li: LinkedinInput, p: FullProfile): LinkedinAnalysis {
  const on = <T extends Record<string, unknown>>(xs: T[]) => xs.filter((x) => x.enabled !== false);
  const profileSkills = on(p.sections.skills).map((s) => String(s.name));
  const targets = p.basics.targetRoles.map((r) => r.toLowerCase());
  const headline = li.headline.trim();
  const about = li.about.trim();
  const hl = headline.toLowerCase();
  const ab = about.toLowerCase();
  const headlineSkills = findSkills(headline);
  const aboutSkills = findSkills(about);
  const liSkills = li.skills.map((s) => s.toLowerCase());
  const topProfileSkills = profileSkills.slice(0, 5);
  const experiences = on(p.sections.experiences);
  const bullets = experiences.flatMap((e) => (e.highlights as string[]) ?? []);

  const checks: LinkedinCheck[] = [
    { key: "hl-present", area: "headline", label: "Headline present", ok: headline.length >= 20, weight: 8, advice: "Write a headline of at least 20 characters — it's the first thing recruiters read." },
    { key: "hl-role", area: "headline", label: "Headline names a role", ok: targets.some((t) => hl.includes(t)) || /developer|engineer|analyst|designer|manager|scientist|architect|consultant|intern|student/.test(hl), weight: 10, advice: `Name the role you want${targets.length ? ` (e.g. ${p.basics.targetRoles[0]})` : ""} in the headline, not just your current title.` },
    { key: "hl-skills", area: "headline", label: "Headline includes 2+ skills", ok: headlineSkills.length >= 2, weight: 8, advice: "Add 2–3 of your strongest, genuine skills to the headline, separated by · or |." },
    { key: "hl-no-seeking", area: "headline", label: "Headline avoids 'seeking opportunities'", ok: !/seeking|looking for|unemployed|open to work/.test(hl), weight: 4, advice: "Replace 'seeking opportunities' with what you do — use the Open-to-Work setting instead." },
    { key: "ab-present", area: "about", label: "About section written", ok: about.length >= 300, weight: 10, advice: "Write an About section of 300–1,500 characters: who you are, what you build, what you want next." },
    { key: "ab-length", area: "about", label: "About is not too long", ok: about.length <= 2000, weight: 3, advice: "Trim the About section below ~2,000 characters; keep the strongest points." },
    { key: "ab-first", area: "about", label: "About uses first person", ok: about.length === 0 || /\b(i|i'm|i've|my)\b/i.test(about), weight: 4, advice: "Write About in first person ('I build…'), it reads more naturally on LinkedIn." },
    { key: "ab-skills", area: "about", label: "About mentions your key skills", ok: aboutSkills.filter((s) => profileSkills.map((x) => x.toLowerCase()).includes(s.toLowerCase())).length >= 3, weight: 8, advice: `Mention your key skills in About (${topProfileSkills.join(", ") || "add skills to your profile first"}) — LinkedIn search indexes this text.` },
    { key: "ab-numbers", area: "about", label: "About includes a measurable result", ok: /\d/.test(about), weight: 6, advice: "Add one or two real numbers (users, %, team size, years) to About — only if they're true." },
    { key: "ab-cta", area: "about", label: "About ends with a call to action", ok: /\b(reach out|contact|connect|email|message|let's talk|get in touch)\b/i.test(ab), weight: 3, advice: "End About with how to reach you or what you're open to." },
    { key: "sk-count", area: "skills", label: "10+ skills listed", ok: li.skills.length >= 10, weight: 8, advice: "List at least 10 skills you genuinely have; recruiters filter by them." },
    { key: "sk-match", area: "skills", label: "Top profile skills are on LinkedIn", ok: topProfileSkills.length > 0 && topProfileSkills.every((s) => liSkills.includes(s.toLowerCase())), weight: 8, advice: `Add your top profile skills to LinkedIn: ${topProfileSkills.filter((s) => !liSkills.includes(s.toLowerCase())).join(", ") || "all present"}.` },
    { key: "ex-present", area: "experience", label: "Experience or internship exists", ok: experiences.length > 0, weight: 8, advice: "Add your experience or internships to your profile and mirror them on LinkedIn." },
    { key: "ex-numbers", area: "experience", label: "Experience bullets include numbers", ok: bullets.some((b) => /\d/.test(b)), weight: 6, advice: "Use the same measurable bullets from your resume in LinkedIn Experience." },
    { key: "pr-url", area: "profile", label: "Custom profile URL set", ok: li.customUrl.length > 0, weight: 3, advice: "Set a custom URL (linkedin.com/in/your-name) — it looks professional on resumes." },
    { key: "pr-featured", area: "profile", label: "Featured section has items", ok: li.featured.length > 0, weight: 3, advice: "Feature 1–3 items: a project, portfolio, certificate or article." },
  ];

  const total = checks.reduce((a, c) => a + c.weight, 0);
  const got = checks.filter((c) => c.ok).reduce((a, c) => a + c.weight, 0);
  const areas = {} as LinkedinAnalysis["areas"];
  for (const area of ["headline", "about", "skills", "experience", "profile"] as const) {
    const cs = checks.filter((c) => c.area === area);
    areas[area] = Math.round((cs.filter((c) => c.ok).reduce((a, c) => a + c.weight, 0) / cs.reduce((a, c) => a + c.weight, 0)) * 100);
  }
  return { score: Math.round((got / total) * 100), checks, areas };
}
