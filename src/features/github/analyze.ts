import type { GithubAnalysis, GithubCheck, GithubSnapshot } from "./schemas";

/* Pure GitHub analysis over a fetched snapshot. Only ever claims what was actually retrieved. */

export function analyzeGithub(s: GithubSnapshot, fetchedAt: string): GithubAnalysis {
  const own = s.repos.filter((r) => !r.fork);
  const checked = own.filter((r) => r.hasReadme !== null);
  const withReadme = checked.filter((r) => r.hasReadme);
  const goodReadme = checked.filter((r) => (r.readmeLength ?? 0) >= 400);
  const withDesc = own.filter((r) => r.description.trim().length >= 20);
  const withTopics = own.filter((r) => r.topics.length > 0);
  const recent = own.filter((r) => Date.now() - new Date(r.pushedAt).getTime() < 180 * 24 * 3600 * 1000);
  const pct = (n: number, d: number) => (d ? n / d : 0);
  const langCount = new Map<string, number>();
  for (const r of own) if (r.language) langCount.set(r.language, (langCount.get(r.language) ?? 0) + 1);
  const languages = [...langCount.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);

  const checks: GithubCheck[] = [
    { key: "name", area: "profile", label: "Display name set", ok: s.name.trim().length > 0, weight: 3, advice: "Add your real name so recruiters can match you to your resume." },
    { key: "bio", area: "profile", label: "Bio written", ok: s.bio.trim().length >= 20, weight: 8, advice: "Write a one-line bio: what you build and with what (e.g. 'Backend developer · Java, Spring Boot')." },
    { key: "location", area: "profile", label: "Location set", ok: s.location.trim().length > 0, weight: 2, advice: "Add your location — recruiters filter by it." },
    { key: "blog", area: "profile", label: "Website / portfolio linked", ok: s.blog.trim().length > 0, weight: 4, advice: "Link your portfolio or LinkedIn from the profile." },
    { key: "readme", area: "readme", label: "Profile README exists", ok: s.profileReadme !== null && s.profileReadme.trim().length > 0, weight: 12, advice: `Create a repository named "${s.username}/${s.username}" with a README.md — it becomes your profile page.` },
    { key: "readme-rich", area: "readme", label: "Profile README is substantial", ok: (s.profileReadme?.length ?? 0) >= 500, weight: 6, advice: "Expand the profile README: who you are, top skills, 3 highlighted projects with links, how to reach you." },
    { key: "repos", area: "repos", label: "3+ original (non-fork) repositories", ok: own.length >= 3, weight: 10, advice: "Publish at least three original projects; forks don't show your work." },
    { key: "desc", area: "repos", label: "Most repos have a description", ok: own.length > 0 && pct(withDesc.length, own.length) >= 0.7, weight: 10, advice: `Add a one-line description to repos missing one: ${own.filter((r) => r.description.trim().length < 20).slice(0, 5).map((r) => r.name).join(", ") || "none"}.` },
    { key: "topics", area: "repos", label: "Repos use topics", ok: own.length > 0 && pct(withTopics.length, own.length) >= 0.5, weight: 4, advice: "Add topics (e.g. java, spring-boot, rest-api) to your repos so they're discoverable." },
    { key: "repo-readme", area: "documentation", label: "Checked repos have a README", ok: checked.length > 0 && pct(withReadme.length, checked.length) >= 0.8, weight: 12, advice: `Add README.md to: ${checked.filter((r) => !r.hasReadme).map((r) => r.name).join(", ") || "none of the checked repos"}.` },
    { key: "repo-readme-quality", area: "documentation", label: "READMEs explain setup and usage", ok: checked.length > 0 && pct(goodReadme.length, checked.length) >= 0.6, weight: 10, advice: "Good READMEs have: what it does, screenshot/demo, tech stack, how to run, what you learned. Aim for 400+ characters." },
    { key: "recent", area: "activity", label: "Active in the last 6 months", ok: recent.length > 0, weight: 8, advice: "Push something recent — even small improvements to an existing project signal you're active." },
    { key: "stars", area: "activity", label: "At least one repo with a star", ok: own.some((r) => r.stars > 0), weight: 3, advice: "Share your best project in communities or with peers; a few stars adds credibility." },
    { key: "langs", area: "activity", label: "Languages reflect your skills", ok: languages.length >= 2, weight: 4, advice: "Show range: at least two languages/stacks across your projects (only ones you actually use)." },
  ];

  const total = checks.reduce((a, c) => a + c.weight, 0);
  const got = checks.filter((c) => c.ok).reduce((a, c) => a + c.weight, 0);
  const areas = {} as GithubAnalysis["areas"];
  for (const area of ["profile", "readme", "repos", "documentation", "activity"] as const) {
    const cs = checks.filter((c) => c.area === area);
    areas[area] = Math.round((cs.filter((c) => c.ok).reduce((a, c) => a + c.weight, 0) / cs.reduce((a, c) => a + c.weight, 0)) * 100);
  }
  return { score: Math.round((got / total) * 100), checks, areas, languages, fetchedAt };
}
