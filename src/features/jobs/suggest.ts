import type { AtsResult, ParsedJob } from "@/features/ats/analyze";
import type { FullProfile } from "@/features/profile/readiness";

/* Pure: turn a profile-wide analysis into concrete, honest suggestions. */

export function buildSuggestions(profile: FullProfile, job: ParsedJob, r: AtsResult) {
  const required = new Set(job.requiredSkills);
  const skillsToLearn = r.missing.map((name) => ({ name, required: required.has(name) })).sort((a, b) => Number(b.required) - Number(a.required));

  const resumeChanges: string[] = [];
  const profileChanges: string[] = [];
  const linkedinChanges: string[] = [];

  if (r.partial.length) resumeChanges.push(`Make sure your resume for this role shows: ${r.partial.join(", ")} — these are already in your profile.`);
  if (r.matched.length) resumeChanges.push(`Lead with your strongest matches (${r.matched.slice(0, 5).join(", ")}) in the summary and the first experience bullets.`);
  if (job.keywords.length) resumeChanges.push(`Mirror the job's wording where it's genuinely true for you: ${job.keywords.slice(0, 6).join(", ")}.`);
  if (r.stats.measurableBullets < Math.max(2, r.stats.bulletCount * 0.3)) resumeChanges.push("Add measurable outcomes to bullets where you have real numbers (users, %, latency, revenue).");

  const summary = profile.basics.summary.toLowerCase();
  const missingInSummary = r.matched.filter((s) => !summary.includes(s.toLowerCase())).slice(0, 4);
  if (job.title && !profile.basics.headline.toLowerCase().includes(job.title.toLowerCase().split(" ")[0])) profileChanges.push(`Consider a headline that references “${job.title}” if that's the direction you want.`);
  if (missingInSummary.length) profileChanges.push(`Your summary doesn't mention ${missingInSummary.join(", ")} even though you have them — mention the ones that matter most.`);
  if (job.yearsRequired !== null && r.stats.yearsExperience < job.yearsRequired) profileChanges.push(`You list ~${r.stats.yearsExperience} years vs ${job.yearsRequired}+ asked. Include internships and freelance work if you have them — never stretch dates.`);
  if (job.certifications.length) profileChanges.push(`The posting mentions certifications (${job.certifications.slice(0, 3).join(", ")}). Add them to your profile only if you hold them.`);

  if (profile.basics.headline) linkedinChanges.push(`Align your LinkedIn headline with the role, e.g. “${job.title || "Target role"} · ${r.matched.slice(0, 3).join(", ")}”.`);
  if (r.matched.length) linkedinChanges.push(`Pin ${r.matched.slice(0, 3).join(", ")} at the top of your LinkedIn Skills so recruiters filtering for this role find you.`);
  linkedinChanges.push("Use the same measurable achievements from your resume in the LinkedIn Experience section.");

  return { skillsToLearn, resumeChanges, profileChanges, linkedinChanges };
}
