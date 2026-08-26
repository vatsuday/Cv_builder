import { blankSection, newId, type ResumeContent, type ResumeItem, type ResumeSection, type SectionType } from "@/features/resume/content";

/* Heuristic conversion of extracted resume text into structured content.
   Conservative by design: anything we can't classify lands in a "custom" section, never dropped. */

const HEADINGS: { type: SectionType; re: RegExp }[] = [
  { type: "summary", re: /^(professional\s+)?(summary|profile|objective|about( me)?|career\s+(summary|objective|profile))$/i },
  { type: "experience", re: /^((work|professional|employment)\s+)?(experience|history)|internships?|employment$/i },
  { type: "education", re: /^(education|academic(s| background| qualifications)?|qualifications)$/i },
  { type: "projects", re: /^((key|academic|personal|selected)\s+)?projects?$/i },
  { type: "skills", re: /^((technical|core|key|professional)\s+)?skills?( & tools| and tools| summary)?|technologies|tech(nical)? stack|competencies$/i },
  { type: "certifications", re: /^(certifications?|certificates?|licenses?( & certifications?)?|courses?( & certifications?)?|training)$/i },
  { type: "achievements", re: /^(achievements?|awards?( & honou?rs)?|honou?rs|accomplishments|extracurricular( activities)?|activities)$/i },
  { type: "languages", re: /^languages?$/i },
];

const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/;
/** Page furniture PDF extractors leave behind: "Page 1 of 2", "-- 1 of 1 --", "2/3", "Continued…". */
const PAGE_MARKER = /^\s*[-–—•·|]*\s*((page\s*)?\d{1,3}\s*(of|\/)\s*\d{1,3}|page\s*\d{1,3}|continued(\s+on\s+next\s+page)?)\s*[-–—•·|]*\s*$/i;
/** A plausible person name has letters in it and is not a date or a number. */
const NAMEISH = (t: string) => /[a-zA-Z]{2}/.test(t) && !DATE_RANGE.test(t) && !/^\d[\d\s./-]*$/.test(t) && (t.replace(/[^a-zA-Z]/g, "").length / t.length) > 0.5;
const PHONE = /(\+?\d[\d\s().-]{7,}\d)/;
const URL = /((https?:\/\/)?(www\.)?[\w-]+\.(com|io|dev|in|org|net|me|co)(\/[^\s|,]*)?)/gi;
const DATE = /((jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{4}|\b(19|20)\d{2}\b|present|current|till date|ongoing)/i;
const DATE_RANGE = new RegExp(`${DATE.source}\\s*([-–—to]+|until)\\s*${DATE.source}|${DATE.source}`, "i");
const BULLET = /^\s*([•·▪■●◦*\-–—>]|\d+[.)])\s+/;

function classify(line: string): SectionType | null {
  const t = line.trim().replace(/[:\s]+$/, "");
  if (t.length > 40 || t.length < 3) return null;
  // Headings are short, often uppercase or title case, without sentence punctuation.
  const upperish = t === t.toUpperCase() || /^[A-Z][a-z]+(\s[&A-Za-z]+){0,3}$/.test(t);
  if (!upperish) return null;
  for (const h of HEADINGS) if (h.re.test(t)) return h.type;
  return null;
}

function parseHeader(lines: string[]) {
  const head = lines.slice(0, 12);
  const joined = head.join("  ");
  const email = joined.match(EMAIL)?.[0] ?? "";
  const phone = joined.replace(email, "").match(PHONE)?.[0]?.trim() ?? "";
  const links = [...new Set((joined.match(URL) ?? []).filter((u) => !u.includes("@")).map((u) => u.trim()))].slice(0, 6);
  let name = "";
  let title = "";
  for (const l of head) {
    const t = l.trim();
    if (!t || EMAIL.test(t) || PHONE.test(t) || /https?:|www\.|linkedin|github/i.test(t)) continue;
    if (!name && t.length <= 60 && !/[.,;:]$/.test(t) && t.split(/\s+/).length <= 6 && !classify(t) && NAMEISH(t)) { name = t.replace(/\s+/g, " "); continue; }
    if (name && !title && t.length <= 100 && !classify(t)) { title = t; break; }
  }
  const locLine = head.find((l) => /\b([A-Z][a-z]+,\s*[A-Z][a-zA-Z ]+)\b/.test(l) && !EMAIL.test(l));
  const location = locLine?.match(/([A-Z][a-z]+(?:\s[A-Z][a-z]+)?,\s*[A-Z][a-zA-Z ]+?)(?=$|\s{2,}|\s*[|•·])/)?.[1] ?? "";
  return { name, title, email, phone, location, links };
}

/** Split a section body into items: a new item starts at a line with a date range, or after a blank line, or at an unbulleted "title" line following bullets. */
function parseItems(body: string[], type: SectionType): ResumeItem[] {
  const items: ResumeItem[] = [];
  let cur: ResumeItem | null = null;
  let lastWasBullet = false;
  const push = () => { if (cur && (cur.title || cur.bullets.length || cur.description)) items.push(cur); cur = null; };
  for (const raw of body) {
    const line = raw.trim();
    if (!line) { if (lastWasBullet || cur?.description) push(); lastWasBullet = false; continue; }
    const isBullet = BULLET.test(line);
    const hasDate = DATE_RANGE.test(line);
    // A new item starts on an unbulleted line after bullets, or on a dated line when the current item already has its date/body.
    const startsNew = !cur || (!isBullet && (lastWasBullet || (hasDate && (cur.dateRange !== "" || cur.bullets.length > 0 || cur.description !== ""))));
    if (startsNew) {
      push();
      cur = { id: newId("i"), title: "", subtitle: "", dateRange: "", location: "", description: "", bullets: [], tags: [] };
      const withoutDate = line.replace(DATE_RANGE, "").replace(/[|•·–—-]\s*$/, "").trim();
      cur.dateRange = line.match(DATE_RANGE)?.[0]?.trim() ?? "";
      const parts = withoutDate.split(/\s+[|•·]\s+|\s{2,}|,\s(?=[A-Z])/).map((p) => p.trim()).filter(Boolean);
      cur.title = parts[0] ?? withoutDate;
      cur.subtitle = parts.slice(1).join(" · ");
      lastWasBullet = false;
      continue;
    }
    if (!cur) continue; // unreachable: startsNew handles the null case; keeps narrowing explicit
    if (isBullet) { cur.bullets.push(line.replace(BULLET, "").trim()); lastWasBullet = true; continue; }
    // Continuation line
    if (hasDate && !cur.dateRange) cur.dateRange = line.match(DATE_RANGE)?.[0]?.trim() ?? "";
    else if (!cur.subtitle && cur.title && !cur.bullets.length && line.length < 120) cur.subtitle = line;
    else cur.description = [cur.description, line].filter(Boolean).join(" ");
    lastWasBullet = false;
  }
  push();
  // Skills: turn everything into tags on one item.
  if (type === "skills" || type === "languages") {
    const text = body.join("\n");
    const tags = [...new Set(text.split(/[\n,•·|;]+/)
      .map((t) => t.replace(/^[^:]{1,30}:\s*/, "").replace(BULLET, "").replace(/^[-–—\s]+|[-–—\s]+$/g, "").trim())
      .filter((t) => t && t.length <= 60 && !PAGE_MARKER.test(t)))];
    return tags.length ? [{ id: newId("i"), title: "", subtitle: "", dateRange: "", location: "", description: "", bullets: [], tags }] : [];
  }
  return items;
}

export function structureText(text: string): ResumeContent {
  // Page furniture is noise for every downstream consumer — drop it before structuring.
  const lines = text.split("\n").filter((l) => !PAGE_MARKER.test(l));
  // Find heading positions.
  const marks: { idx: number; type: SectionType; title: string }[] = [];
  lines.forEach((l, idx) => { const t = classify(l); if (t) marks.push({ idx, type: t, title: l.trim().replace(/[:\s]+$/, "") }); });
  const headerEnd = marks[0]?.idx ?? Math.min(lines.length, 8);
  const header = parseHeader(lines.slice(0, headerEnd));

  const sections: ResumeSection[] = [];
  const seen = new Set<SectionType>();
  const pre = lines.slice(header.name ? 1 : 0, headerEnd).filter((l) => l.trim() && !EMAIL.test(l) && !PHONE.test(l) && !/https?:|www\./i.test(l) && l.trim() !== header.title).map((l) => l.trim());
  const preText = pre.join(" ");
  if (!marks.some((m) => m.type === "summary") && preText.split(/\s+/).length >= 15) sections.push({ ...blankSection("summary"), text: preText });

  marks.forEach((m, i) => {
    const body = lines.slice(m.idx + 1, marks[i + 1]?.idx ?? lines.length);
    const type = seen.has(m.type) && m.type !== "custom" ? "custom" : m.type;
    seen.add(m.type);
    const sec = blankSection(type, m.title.length <= 40 ? toTitle(m.title) : m.title);
    if (type === "summary") sec.text = body.map((l) => l.trim()).filter(Boolean).join(" ");
    else sec.items = parseItems(body, type);
    if (sec.text || sec.items.length) sections.push(sec);
  });

  if (sections.length === 0 && text.trim()) {
    sections.push({ ...blankSection("custom", "Resume"), text: text.trim().slice(0, 3000) });
  }
  return { header, sections };
}

function toTitle(s: string) {
  return s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\bAnd\b/g, "and");
}
