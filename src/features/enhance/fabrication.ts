/* Guard against the AI introducing facts. Compares original vs improved and flags any NEW number,
   percentage, or specific claim (technology / proper noun / acronym) that wasn't in the original. */

const NUM = /\d[\d,.]*\s*%?|\b\d+[kKmMbB]\b/g;
// Claim-like tokens: TitleCase (Kubernetes), ALLCAPS (AWS), tech tokens (Node.js, C++, CI/CD).
const CLAIM = /\b[A-Z][a-zA-Z0-9]+(?:\.[a-zA-Z0-9]+)?\b|\b[A-Z]{2,}\b|\b[A-Za-z]+\+\+|\b[A-Za-z]+\/[A-Za-z]+\b/g;
const isTechShape = (t: string) => /[A-Z]{2,}|\+\+|\/|\./.test(t); // ALLCAPS / C++ / CI/CD / Node.js

function numbers(text: string): Set<string> {
  const out = new Set<string>();
  for (const m of text.matchAll(NUM)) out.add(m[0].toLowerCase().replace(/[.,]$/, ""));
  return out;
}

export interface FabricationCheck { ok: boolean; addedNumbers: string[]; addedClaims: string[] }

export function checkFabrication(original: string, improved: string): FabricationCheck {
  const origLower = original.toLowerCase();
  const origNums = numbers(original);
  const addedNumbers = [...numbers(improved)].filter((n) => !origNums.has(n));

  const added: string[] = [];
  for (const m of improved.matchAll(CLAIM)) {
    const tok = m[0];
    if (origLower.includes(tok.toLowerCase())) continue; // fact already present
    const start = m.index ?? 0;
    const before = improved.slice(0, start).replace(/\s+$/, "");
    const sentenceInitial = before === "" || /[.!?]$/.test(before);
    // Sentence-initial plain TitleCase (e.g. "Cut", "Developed") is ordinary capitalisation — ignore.
    if (sentenceInitial && !isTechShape(tok)) continue;
    added.push(tok);
  }
  const addedClaims = [...new Set(added)];
  return { ok: addedNumbers.length === 0 && addedClaims.length === 0, addedNumbers, addedClaims };
}
