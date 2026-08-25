import type { PortfolioData } from "./build";
import type { PortfolioTemplateId } from "./schemas";

/* One responsive public page, five visual themes. Server component; no client JS required. */

type Theme = { page: string; hero: string; heroText: string; heading: string; card: string; chip: string; link: string; font: string; sectionTitle: string };

function theme(id: PortfolioTemplateId): Theme {
  const base = { link: "underline underline-offset-4", font: "font-sans" };
  switch (id) {
    case "developer":
      return { ...base, page: "bg-zinc-950 text-zinc-100", hero: "bg-zinc-900 border-b border-zinc-800", heroText: "text-zinc-400", heading: "text-white", card: "bg-zinc-900 border border-zinc-800", chip: "bg-zinc-800 text-zinc-200", sectionTitle: "font-mono text-sm uppercase tracking-widest text-emerald-400", font: "font-mono" };
    case "minimal":
      return { ...base, page: "bg-white text-neutral-900", hero: "bg-white", heroText: "text-neutral-500", heading: "text-neutral-900 font-serif", card: "border-b border-neutral-200", chip: "border border-neutral-300 text-neutral-700", sectionTitle: "font-serif text-2xl text-neutral-900" };
    case "corporate":
      return { ...base, page: "bg-slate-50 text-slate-900", hero: "bg-slate-900 text-white", heroText: "text-slate-300", heading: "text-white", card: "bg-white border border-slate-200 shadow-sm", chip: "bg-slate-100 text-slate-800", sectionTitle: "text-lg font-semibold uppercase tracking-wide text-slate-700 border-l-4 pl-3", font: "font-sans" };
    case "creative":
      return { ...base, page: "bg-amber-50 text-stone-900", hero: "text-white", heroText: "text-white/80", heading: "text-white text-5xl", card: "bg-white rounded-3xl shadow-md", chip: "bg-stone-900 text-white", sectionTitle: "text-3xl font-black", font: "font-sans" };
    default:
      return { ...base, page: "bg-gray-50 text-gray-900", hero: "text-white", heroText: "text-white/85", heading: "text-white", card: "bg-white rounded-2xl border border-gray-200 shadow-sm", chip: "bg-blue-50 text-blue-800", sectionTitle: "text-xl font-semibold text-gray-900", font: "font-sans" };
  }
}

export function PortfolioPage({ data, templateId, previewBanner }: { data: PortfolioData; templateId: PortfolioTemplateId; previewBanner?: string }) {
  const t = theme(templateId);
  const heroStyle = templateId === "creative" || templateId === "modern" ? { background: templateId === "modern" ? `linear-gradient(135deg, ${data.accent}, #111827)` : data.accent } : undefined;
  const accentStyle = { color: data.accent };
  const has = (k: PortfolioData["sections"][number]) => data.sections.includes(k);

  return (
    <div className={`min-h-dvh ${t.page} ${t.font}`}>
      {previewBanner && <p className="bg-amber-500 px-4 py-2 text-center text-sm font-medium text-black">{previewBanner}</p>}
      <header className={`${t.hero} px-6 py-16 sm:py-24`} style={heroStyle}>
        <div className="mx-auto max-w-4xl">
          <h1 className={`text-4xl font-bold tracking-tight sm:text-5xl ${t.heading}`}>{data.name}</h1>
          {data.headline && <p className={`mt-3 text-xl ${t.heroText}`}>{data.headline}</p>}
          {data.tagline && <p className={`mt-2 max-w-2xl ${t.heroText}`}>{data.tagline}</p>}
          {data.location && <p className={`mt-4 text-sm ${t.heroText}`}>{data.location}</p>}
          {data.links.length > 0 && (
            <nav aria-label="Profiles" className="mt-6 flex flex-wrap gap-3 text-sm">
              {data.links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className={`rounded-full px-3 py-1 capitalize ${t.chip}`}>{l.platform}</a>)}
            </nav>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-14 px-6 py-12">
        {has("about") && <section aria-labelledby="about"><h2 id="about" className={t.sectionTitle} style={templateId === "corporate" ? { borderColor: data.accent } : undefined}>About</h2><p className="mt-4 max-w-3xl whitespace-pre-wrap leading-relaxed">{data.summary}</p></section>}

        {has("skills") && (
          <section aria-labelledby="skills"><h2 id="skills" className={t.sectionTitle} style={templateId === "corporate" ? { borderColor: data.accent } : undefined}>Skills</h2>
            <ul className="mt-4 flex flex-wrap gap-2">{data.skills.map((s) => <li key={s.name} className={`rounded-full px-3 py-1 text-sm ${t.chip}`}>{s.name}</li>)}</ul>
          </section>
        )}

        {has("experience") && (
          <section aria-labelledby="experience"><h2 id="experience" className={t.sectionTitle} style={templateId === "corporate" ? { borderColor: data.accent } : undefined}>Experience</h2>
            <ul className="mt-4 space-y-4">
              {data.experience.map((e, i) => (
                <li key={i} className={`p-5 ${t.card}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="text-lg font-semibold">{e.title}</h3><span className="text-sm opacity-70">{e.range}</span></div>
                  <p className="opacity-80">{e.company}</p>
                  {e.description && <p className="mt-2 text-sm leading-relaxed">{e.description}</p>}
                  {e.highlights.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{e.highlights.map((h, j) => <li key={j}>{h}</li>)}</ul>}
                  {e.technologies.length > 0 && <p className="mt-2 text-xs opacity-70">{e.technologies.join(" · ")}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {has("projects") && (
          <section aria-labelledby="projects"><h2 id="projects" className={t.sectionTitle} style={templateId === "corporate" ? { borderColor: data.accent } : undefined}>Projects</h2>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2">
              {data.projects.map((p, i) => (
                <li key={i} className={`p-5 ${t.card}`}>
                  <h3 className="text-lg font-semibold">{p.name}</h3>
                  {p.role && <p className="text-sm opacity-70">{p.role}</p>}
                  {p.description && <p className="mt-2 text-sm leading-relaxed">{p.description}</p>}
                  {p.technologies.length > 0 && <p className="mt-2 text-xs opacity-70">{p.technologies.join(" · ")}</p>}
                  <p className="mt-3 flex gap-4 text-sm">
                    {p.url && <a href={p.url} target="_blank" rel="noopener noreferrer" className={t.link} style={accentStyle}>Live</a>}
                    {p.repoUrl && <a href={p.repoUrl} target="_blank" rel="noopener noreferrer" className={t.link} style={accentStyle}>Code</a>}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {has("certifications") && (
          <section aria-labelledby="certs"><h2 id="certs" className={t.sectionTitle} style={templateId === "corporate" ? { borderColor: data.accent } : undefined}>Certifications</h2>
            <ul className="mt-4 space-y-2 text-sm">{data.certifications.map((c, i) => <li key={i}><span className="font-medium">{c.name}</span>{c.issuer && <span className="opacity-70"> · {c.issuer}</span>}{c.date && <span className="opacity-70"> · {c.date}</span>}</li>)}</ul>
          </section>
        )}

        {has("achievements") && (
          <section aria-labelledby="ach"><h2 id="ach" className={t.sectionTitle} style={templateId === "corporate" ? { borderColor: data.accent } : undefined}>Achievements</h2>
            <ul className="mt-4 space-y-2 text-sm">{data.achievements.map((a, i) => <li key={i}><span className="font-medium">{a.title}</span>{a.issuer && <span className="opacity-70"> · {a.issuer}</span>}{a.date && <span className="opacity-70"> · {a.date}</span>}</li>)}</ul>
          </section>
        )}

        {has("contact") && (
          <section aria-labelledby="contact"><h2 id="contact" className={t.sectionTitle} style={templateId === "corporate" ? { borderColor: data.accent } : undefined}>Contact</h2>
            <ul className="mt-4 space-y-1 text-sm">
              {data.email && <li><a href={`mailto:${data.email}`} className={t.link} style={accentStyle}>{data.email}</a></li>}
              {data.phone && <li>{data.phone}</li>}
              {data.links.map((l) => <li key={l.url}><a href={l.url} target="_blank" rel="noopener noreferrer" className={`${t.link} capitalize`} style={accentStyle}>{l.platform}</a></li>)}
            </ul>
          </section>
        )}
      </main>
      <footer className="px-6 py-8 text-center text-xs opacity-60">Built with CareerOS</footer>
    </div>
  );
}
