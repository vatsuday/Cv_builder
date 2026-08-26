"use client";

import { cn } from "@/lib/utils";
import { normalizeConfig, type TemplateId } from "./schemas";
import { SIDEBAR_TYPES, TEMPLATE_SPECS, type TemplateSpec } from "./template-specs";
import { contentToResumeData, type RenderItem, type RenderSection, type ResumeData } from "./build";
import { SAMPLE_CONTENT } from "./sample-resume";

/* Real-text miniature resume for the gallery cards — an HTML mirror of the PDF
   renderer (pdf.tsx) driven by the same TemplateSpec, so the card IS the template:
   same header composition, column layout, item layout, dividers, skills style and
   signature colour, just scaled to card size. Fed the user's actual resume data;
   falls back to a sample persona when they have none. */

export type PreviewData = Pick<ResumeData, "name" | "headline" | "contact" | "links" | "sections">;

export const SAMPLE_PREVIEW: PreviewData = contentToResumeData(SAMPLE_CONTENT, normalizeConfig({}));

const B = 5.4; // mini base font size in px

function accentOf(t: TemplateSpec) {
  return t.accentUse === "none" ? "#191b1e" : t.defaultAccent ?? "#2563eb";
}
function fontOf(t: TemplateSpec) {
  return t.font === "serif" ? "Georgia, 'Times New Roman', serif" : "Arial, Helvetica, sans-serif";
}

function orderSections(sections: RenderSection[], t: TemplateSpec): RenderSection[] {
  return sections
    .map((sec, idx) => ({ sec, rank: t.sectionPriority[sec.key] ?? 100 + idx }))
    .sort((a, b) => a.rank - b.rank)
    .map((x) => x.sec);
}

function Heading({ t, title, mini }: { t: TemplateSpec; title: string; mini?: boolean }) {
  const accent = accentOf(t);
  const caps = t.sectionCase === "uppercase" || t.sectionStyle === "caps-only";
  const color = t.sectionStyle === "caps-only" ? "#666" : t.accentUse === "none" ? "#191b1e" : accent;
  const headFont = t.font === "mono-head" ? "'Courier New', monospace" : fontOf(t);
  return (
    <div
      className={cn(t.headingAlign === "center" && "text-center")}
      style={{
        fontFamily: headFont, fontWeight: 700, color, letterSpacing: caps ? 0.5 : 0.1,
        fontSize: mini ? B : B * 1.15, textTransform: caps ? "uppercase" : "none",
        borderBottom: t.sectionStyle === "thick-rule" ? "1.4px solid #222" : t.sectionStyle === "rule" || t.sectionStyle === "double-rule" ? `0.7px solid ${t.accentUse === "none" ? "#555" : accent}` : t.sectionStyle === "underline" ? "0.7px solid #555" : undefined,
        borderLeft: t.sectionStyle === "left-bar" ? `2.5px solid ${accent}` : undefined,
        paddingLeft: t.sectionStyle === "left-bar" ? 3 : t.sectionStyle === "boxed" ? 4 : 0,
        backgroundColor: t.sectionStyle === "boxed" ? "#eef0f4" : undefined,
        padding: t.sectionStyle === "boxed" ? "1px 4px" : undefined,
        marginBottom: 2,
      }}
    >
      {title}
      {t.sectionStyle === "double-rule" && <div style={{ borderBottom: `0.7px solid ${t.accentUse === "none" ? "#555" : accent}`, marginTop: 1 }} />}
    </div>
  );
}

function Bullets({ items, t }: { items: string[]; t: TemplateSpec }) {
  return (
    <div>
      {items.map((b, i) => (
        <div key={i} className="flex gap-[2px]" style={{ fontSize: B, color: "#2a2d31" }}>
          <span className="shrink-0">{t.bulletChar}</span>
          <span className="line-clamp-2">{b}</span>
        </div>
      ))}
    </div>
  );
}

function Item({ i, t, compact }: { i: RenderItem; t: TemplateSpec; compact?: boolean }) {
  const bullets = i.bullets.slice(0, compact ? 0 : 3);
  if (t.itemLayout === "date-left" && !compact) {
    return (
      <div className="mb-1 flex gap-[5px]">
        <div className="w-[16%] shrink-0" style={{ fontSize: B * 0.9, color: "#666" }}>{i.dateRange}</div>
        <div className="min-w-0 flex-1">
          <div style={{ fontSize: B, fontWeight: 700 }}>{i.title}</div>
          {i.subtitle && <div style={{ fontSize: B * 0.95, color: "#555", fontStyle: t.subtitleItalic ? "italic" : undefined }}>{i.subtitle}</div>}
          <Bullets items={bullets} t={t} />
        </div>
      </div>
    );
  }
  if (t.itemLayout === "company-first" && i.subtitle && !compact) {
    return (
      <div className="mb-1">
        <div className="flex justify-between gap-1"><span style={{ fontSize: B, fontWeight: 700 }}>{i.subtitle}</span><span style={{ fontSize: B * 0.9, color: "#666" }}>{i.dateRange}</span></div>
        <div style={{ fontSize: B * 0.95, color: "#444" }}>{i.title}</div>
        <Bullets items={bullets} t={t} />
      </div>
    );
  }
  return (
    <div className="mb-1">
      <div className="flex justify-between gap-1">
        <span className="min-w-0 truncate" style={{ fontSize: B, fontWeight: 700 }}>
          {i.title}
          {t.datePlacement === "inline" && i.dateRange && !compact ? <span style={{ fontWeight: 400, color: "#666" }}>  — {i.dateRange}</span> : null}
        </span>
        {t.datePlacement === "right" && i.dateRange && !compact ? <span className="shrink-0" style={{ fontSize: B * 0.9, color: "#666" }}>{i.dateRange}</span> : null}
      </div>
      {i.subtitle && <div style={{ fontSize: B * 0.95, color: "#555", fontStyle: t.subtitleItalic ? "italic" : undefined }}>{i.subtitle}</div>}
      {!compact && <Bullets items={bullets} t={t} />}
    </div>
  );
}

function Skills({ t, items }: { t: TemplateSpec; items: { id: string; title: string }[] }) {
  const accent = accentOf(t);
  const list = items.slice(0, 8);
  if (t.skillStyle === "chips") {
    return <div className="flex flex-wrap gap-[2px]">{list.map((i) => <span key={i.id} className="rounded-[2px] border px-[3px]" style={{ fontSize: B * 0.92, borderColor: accent, color: "#2a2d31" }}>{i.title}</span>)}</div>;
  }
  if (t.skillStyle === "two-col") {
    const mid = Math.ceil(list.length / 2);
    const col = (chunk: typeof list) => <div className="min-w-0 flex-1">{chunk.map((i) => <div key={i.id} className="truncate" style={{ fontSize: B, color: "#2a2d31" }}>{t.bulletChar} {i.title}</div>)}</div>;
    return <div className="flex gap-2">{col(list.slice(0, mid))}{col(list.slice(mid))}</div>;
  }
  if (t.skillStyle === "lines") {
    return <div style={{ fontSize: B, color: "#2a2d31" }}>{list.map((i) => i.title).join("  ·  ")}</div>;
  }
  return <div className="truncate" style={{ fontSize: B, color: "#2a2d31" }}>{list.map((i) => i.title).join(t.skillStyle === "comma" ? ", " : "  ·  ")}</div>;
}

function Section({ sec, t, compact }: { sec: RenderSection; t: TemplateSpec; compact?: boolean }) {
  const body = (
    <>
      {sec.summaryText && <p className="line-clamp-3" style={{ fontSize: B, color: "#2a2d31" }}>{sec.summaryText}</p>}
      {sec.inline ? <Skills t={t} items={sec.items} /> : sec.items.slice(0, compact ? 2 : 2).map((i) => <Item key={i.id} i={i} t={t} compact={compact} />)}
    </>
  );
  if (t.layout === "label-left") {
    return (
      <div className="mb-1.5 flex gap-[6px]">
        <div className="w-[19%] shrink-0"><Heading t={t} title={sec.title} mini /></div>
        <div className="min-w-0 flex-1">{body}</div>
      </div>
    );
  }
  return <div className="mb-1.5"><Heading t={t} title={sec.title} mini={compact} />{body}</div>;
}

export function TemplatePreviewCard({ id, data, className }: { id: TemplateId; data?: PreviewData | null; className?: string }) {
  const t = TEMPLATE_SPECS[id];
  const d = data ?? SAMPLE_PREVIEW;
  const accent = accentOf(t);
  const band = t.header === "band";
  const center = t.header === "center";
  const split = t.header === "split";
  const contactBits = [...d.contact, ...d.links.map((l) => l.label)];
  const words = (d.name || "Your Name").trim().split(/\s+/);
  const initials = words.slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");

  const nameEl = (
    <div
      style={{
        fontFamily: t.font === "mono-head" ? "'Courier New', monospace" : fontOf(t), fontWeight: 700, lineHeight: 1.15,
        fontSize: B * t.nameScale * 1.05, letterSpacing: t.nameTracking * 0.5,
        textTransform: t.nameCase === "uppercase" ? "uppercase" : undefined,
        color: band ? "#fff" : t.accentUse !== "none" ? accent : "#16181b",
      }}
    >
      {t.nameStyle === "two-tone" && words.length > 1
        ? <><span style={{ fontWeight: 400, color: band ? "#dbe4f2" : "#777" }}>{words.slice(0, -1).join(" ")} </span>{words[words.length - 1]}</>
        : d.name || "Your Name"}
    </div>
  );

  const contactEl = t.contact === "strip" ? null : t.contact === "stack"
    ? <div className={cn(split && "text-right")} style={{ fontSize: B * 0.9, color: band ? "#dbe4f2" : "#555" }}>{contactBits.slice(0, 3).map((c, i) => <div key={i} className="truncate">{c}</div>)}</div>
    : <div className="truncate" style={{ fontSize: B * 0.9, color: band ? "#dbe4f2" : "#555" }}>{contactBits.join("  ·  ")}</div>;

  const nameBlock = (
    <div className={cn("min-w-0", center && "text-center")}>
      <div className={cn("flex items-center gap-[4px]", center && "justify-center")}>
        {t.monogram && <span className="shrink-0 border px-[3px] py-[1px]" style={{ fontSize: B * 1.2, fontWeight: 700, borderColor: band ? "#fff" : accent, color: band ? "#fff" : accent }}>{initials}</span>}
        {nameEl}
      </div>
      {t.headerAccentLine && <div className={cn(center && "mx-auto")} style={{ width: 26, height: 2, backgroundColor: accent, margin: "2px 0" }} />}
      {d.headline && <div className="truncate" style={{ fontSize: B * 1.05, color: band ? "#eef2f8" : "#444" }}>{d.headline}</div>}
    </div>
  );

  const ordered = orderSections(d.sections, t);
  const twoCol = t.layout === "sidebar-left" || t.layout === "sidebar-right";
  const sideSecs = twoCol ? ordered.filter((x) => SIDEBAR_TYPES.has(x.key)) : [];
  const mainSecs = twoCol ? ordered.filter((x) => !SIDEBAR_TYPES.has(x.key)) : ordered;
  const sidebar = <div className="w-[30%] shrink-0">{sideSecs.map((s) => <Section key={s.key + s.title} sec={s} t={t} compact />)}</div>;

  return (
    <div aria-hidden className={cn("relative overflow-hidden rounded-md border bg-white text-left leading-[1.35] dark:border-zinc-300", className)} style={{ aspectRatio: "3/4", fontFamily: fontOf(t), color: "#1c1e21" }}>
      {t.topBar && <div style={{ height: 4, backgroundColor: accent }} />}
      <div className={cn(!band && "px-2.5", band && "px-2.5 py-1.5")} style={band ? { backgroundColor: accent } : { paddingTop: t.topBar ? 4 : 8 }}>
        {split
          ? <div className="flex items-start justify-between gap-2">{nameBlock}<div className="w-[36%] shrink-0">{contactEl}</div></div>
          : <>{nameBlock}{contactEl}</>}
        {t.headerRule && !band && <div className="mt-1 border-b border-[#aab1bc]" />}
      </div>
      {t.contact === "strip" && <div className="truncate bg-[#2f3337] px-2.5 py-[2px]" style={{ fontSize: B * 0.9, color: "#e5e9ef" }}>{contactBits.join("    ")}</div>}
      <div className="px-2.5 pt-1.5">
        {twoCol
          ? <div className="flex gap-[7px]">{t.layout === "sidebar-left" && sidebar}<div className="min-w-0 flex-1">{mainSecs.map((s) => <Section key={s.key + s.title} sec={s} t={t} />)}</div>{t.layout === "sidebar-right" && sidebar}</div>
          : mainSecs.map((s) => <Section key={s.key + s.title} sec={s} t={t} />)}
      </div>
    </div>
  );
}
