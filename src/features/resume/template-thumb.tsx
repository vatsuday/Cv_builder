"use client";

import { cn } from "@/lib/utils";
import type { TemplateId } from "./schemas";
import { TEMPLATE_SPECS, type TemplateSpec } from "./template-specs";

/* Schematic card preview generated from the same TemplateSpec the PDF renderer uses,
   so what the card shows (columns, split headers, date gutters, bands, rules, chips)
   is what the PDF does. Pure CSS — no images, loads instantly for 20 cards. */

const ACCENT = "#2563eb";

function Line({ w, h = 3, color = "#c8cdd6", className }: { w: string; h?: number; color?: string; className?: string }) {
  return <div className={className} style={{ width: w, height: h, backgroundColor: color, borderRadius: 1 }} />;
}

function Heading({ t, w, accent }: { t: TemplateSpec; w: string; accent: string }) {
  return (
    <div className={cn("flex items-center gap-1", t.sectionStyle === "boxed" && "bg-black/10 px-1 py-0.5 rounded-[2px]")}>
      {t.sectionStyle === "left-bar" && <div style={{ width: 3, height: 6, backgroundColor: accent }} />}
      <div className="flex w-full flex-col gap-[2px]" style={{ maxWidth: t.sectionStyle === "boxed" ? undefined : w }}>
        <Line w={w} h={4} color={t.sectionStyle === "caps-only" ? "#8a91a0" : t.accentUse !== "none" ? accent : "#5a616c"} />
        {(t.sectionStyle === "rule" || t.sectionStyle === "thick-rule") && <Line w="200%" h={t.sectionStyle === "thick-rule" ? 2 : 1} color={t.sectionStyle === "thick-rule" ? "#5a616c" : "#aab1bc"} />}
        {t.sectionStyle === "double-rule" && <><Line w="200%" h={1} color="#8a91a0" /><Line w="200%" h={1} color="#8a91a0" className="mt-[1px]" /></>}
        {t.sectionStyle === "underline" && <Line w="100%" h={1} color="#5a616c" />}
      </div>
    </div>
  );
}

function ExperienceBlock({ t, accent }: { t: TemplateSpec; accent: string }) {
  const bullets = (
    <div className="flex flex-col gap-[3px]">
      {[86, 72].map((w, i) => (
        <div key={i} className="flex items-center gap-1">
          <div className="size-[3px]" style={{ backgroundColor: "#9aa1ad", borderRadius: t.bulletChar === "•" ? 99 : 0 }} />
          <Line w={`${w}%`} h={2.5} />
        </div>
      ))}
    </div>
  );
  if (t.itemLayout === "date-left") {
    return (
      <div className="flex gap-1.5">
        <Line w="16%" h={3} color="#9aa1ad" />
        <div className="flex flex-1 flex-col gap-[3px]"><Line w="52%" h={3.5} color="#5a616c" /><Line w="38%" h={2.5} />{bullets}</div>
      </div>
    );
  }
  if (t.itemLayout === "company-first") {
    return (
      <div className="flex flex-col gap-[3px]">
        <div className="flex items-start justify-between"><Line w="44%" h={4} color="#3a3f47" /><Line w="15%" h={2.5} /></div>
        <Line w="34%" h={3} color="#8a91a0" />
        {bullets}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-[3px]">
      <div className="flex items-start justify-between">
        <Line w={t.datePlacement === "inline" ? "56%" : "42%"} h={3.5} color="#5a616c" />
        {t.datePlacement === "right" && <Line w="15%" h={2.5} />}
      </div>
      {bullets}
    </div>
  );
}

function SkillsBlock({ t, accent }: { t: TemplateSpec; accent: string }) {
  if (t.skillStyle === "chips") return <div className="flex flex-wrap gap-1">{[26, 18, 30, 22].map((w, i) => <div key={i} className="rounded-sm border" style={{ width: `${w}%`, height: 7, borderColor: accent }} />)}</div>;
  if (t.skillStyle === "lines") return <div className="flex flex-col gap-[3px]"><Line w="92%" h={2.5} /><Line w="70%" h={2.5} /></div>;
  return <Line w="84%" h={2.5} />;
}

export function TemplateThumb({ id, className }: { id: TemplateId; className?: string }) {
  const t = TEMPLATE_SPECS[id];
  const accent = t.accentUse === "none" ? "#3a3f47" : ACCENT;
  const center = t.header === "center";
  const band = t.header === "band";
  const split = t.header === "split";
  const eduFirst = (t.sectionPriority.education ?? 99) < (t.sectionPriority.experience ?? 50);
  const skillsEarly = (t.sectionPriority.skills ?? 99) < (t.sectionPriority.experience ?? 50);

  const contact = t.contact === "stack"
    ? <div className={cn("flex flex-col gap-[2px]", split && "items-end")}><Line w="40%" h={2.5} color={band ? "#c3cfe4" : "#c8cdd6"} /><Line w="34%" h={2.5} color={band ? "#c3cfe4" : "#c8cdd6"} /><Line w="46%" h={2.5} color={band ? "#c3cfe4" : "#c8cdd6"} /></div>
    : <Line w="58%" h={2.5} color={band ? "#c3cfe4" : "#c8cdd6"} />;

  const header = (
    <div className={cn("flex flex-col gap-[3px]", center && "items-center", band && "-m-2.5 mb-1 p-2.5 pb-2")} style={band ? { backgroundColor: accent } : undefined}>
      {split ? (
        <div className="flex w-full items-start justify-between gap-2">
          <div className="flex flex-1 flex-col gap-[3px]">
            <Line w="76%" h={6} color={t.accentUse !== "none" ? accent : "#3a3f47"} />
            {t.headerAccentLine && <Line w="30%" h={2.5} color={accent} />}
            <Line w="52%" h={3} color="#9aa1ad" />
          </div>
          <div className="w-[38%]">{contact}</div>
        </div>
      ) : (
        <>
          <Line w={t.nameCase === "uppercase" ? "70%" : "55%"} h={6} color={band ? "#ffffff" : t.accentUse !== "none" ? accent : "#3a3f47"} />
          {t.headerAccentLine && <Line w="26%" h={2.5} color={accent} />}
          <Line w="42%" h={3} color={band ? "#dbe3f0" : "#9aa1ad"} />
          {contact}
        </>
      )}
      {t.headerRule && <Line w="100%" h={1} color="#aab1bc" className="mt-[2px]" />}
    </div>
  );

  const mainSections = (
    <div className="flex flex-col gap-2">
      {skillsEarly && <div className="flex flex-col gap-[3px]"><Heading t={t} w="30%" accent={accent} /><SkillsBlock t={t} accent={accent} /></div>}
      {eduFirst && <div className="flex flex-col gap-[3px]"><Heading t={t} w="32%" accent={accent} /><Line w="48%" h={3} color="#5a616c" /><Line w="36%" h={2.5} /></div>}
      <div className="flex flex-col gap-[3px]"><Heading t={t} w="38%" accent={accent} /><ExperienceBlock t={t} accent={accent} /></div>
      <div className="flex flex-col gap-[3px]"><Heading t={t} w="30%" accent={accent} />{!eduFirst ? <ExperienceBlock t={t} accent={accent} /> : <Line w="80%" h={2.5} />}</div>
    </div>
  );

  const sidebarCol = (
    <div className="flex w-[31%] shrink-0 flex-col gap-2">
      <div className="flex flex-col gap-[3px]"><Heading t={t} w="70%" accent={accent} /><SkillsBlock t={t} accent={accent} /></div>
      <div className="flex flex-col gap-[3px]"><Heading t={t} w="60%" accent={accent} /><Line w="90%" h={2.5} /><Line w="72%" h={2.5} /></div>
    </div>
  );

  return (
    <div aria-hidden className={cn("relative overflow-hidden rounded-md border bg-white p-2.5", className)} style={{ aspectRatio: "3/4" }}>
      {header}
      <div className="mt-2">
        {t.layout === "single" ? (
          <div className="flex flex-col gap-2">
            {mainSections}
            {!skillsEarly && <div className="flex flex-col gap-[3px]"><Heading t={t} w="26%" accent={accent} /><SkillsBlock t={t} accent={accent} /></div>}
          </div>
        ) : (
          <div className="flex gap-2">
            {t.layout === "sidebar-left" && sidebarCol}
            <div className="flex-1">{mainSections}</div>
            {t.layout === "sidebar-right" && sidebarCol}
          </div>
        )}
      </div>
    </div>
  );
}
