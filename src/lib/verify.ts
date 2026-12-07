// Runs on the server after Claude answers. Each quote Claude gives is looked
// up in the real page text, so a reader can see which figures are backed by
// the report and which need checking by hand.

import type { CheckStatus, Comparison, Figure, Financials, Memo, PageText, Side } from "./types";

// Strip everything that varies between how a PDF stores text and how a
// model copies it out: spacing, case, curly quotes, dash styles.
export function normalise(s: string): string {
  return s
    .toLowerCase()
    .replace(/[‘’‚‛′]/g, "'")
    .replace(/[“”„‟″]/g, '"')
    .replace(/[‐‑‒–—―−]/g, "-")
    .replace(/\s+/g, "");
}

// "£1,204.3m" -> "1204.3", so a KPI value can be found inside its quote.
function digitsOf(value: string): string {
  const m = value.replace(/,/g, "").match(/\d+(\.\d+)?/);
  return m ? m[0] : "";
}

// The ways a number can be printed: 1204.3 -> "1204.3"; 12 -> "12", "12.0", "12.00".
function printedForms(value: number): string[] {
  const abs = Math.abs(value);
  const base = String(abs);
  const forms = new Set([base]);
  for (let dp = 1; dp <= 3; dp++) forms.add(abs.toFixed(dp));
  return [...forms];
}

// True if the number appears as a whole number token in the text: 12.3 must
// not match inside 112.35. Commas are ignored ("1,204.3" == "1204.3").
export function containsNumber(text: string, value: number): boolean {
  const flat = text.replace(/(\d),(?=\d{3}\b)/g, "$1");
  return printedForms(value).some((form) => {
    const escaped = form.replace(/\./g, "\\.");
    return new RegExp(`(?<![\\d.])${escaped}(?![\\d]|\\.\\d)`).test(flat);
  });
}

type Index = Map<number, { norm: string; raw: string }>;

function index(pages: PageText[]): Index {
  return new Map(pages.map((p) => [p.page, { norm: normalise(p.text), raw: p.text }]));
}

// Finds a quote on its cited page, or on another page (reference fixed).
function findQuote(idx: Index, item: { page: number; quote: string }, mustContain?: string): CheckStatus {
  const q = normalise(item.quote);
  const containsFigure = !mustContain || q.replace(/,/g, "").includes(mustContain);
  if (q.length < 8 || !containsFigure) return "not-found";
  if (idx.get(item.page)?.norm.includes(q)) return "matched";
  for (const [page, text] of idx) {
    if (text.norm.includes(q)) {
      item.page = page;
      return "page-corrected";
    }
  }
  return "not-found";
}

export function verifyMemo(memo: Memo, pages: PageText[]) {
  const idx = index(pages);
  let checked = 0;
  let matched = 0;

  const check = (item: { page: number; quote: string }, mustContain?: string) => {
    checked++;
    const status = findQuote(idx, item, mustContain);
    if (status !== "not-found") matched++;
    return status;
  };

  for (const k of memo.kpis) k.check = check(k, digitsOf(k.value));
  for (const r of memo.risks) r.check = check(r);
  for (const f of memo.red_flags) f.check = check(f);

  return { checked, matched };
}

// A figure is usable in calculations only if the number itself is in the
// report. The quote is checked first; if a table's text came out of the PDF
// jumbled, finding the number on the cited page is accepted instead.
export function verifyFigure(fig: Figure, idx: Index): CheckStatus {
  const quoteHasNumber = containsNumber(fig.quote, fig.value);
  if (quoteHasNumber) {
    const status = findQuote(idx, fig);
    if (status !== "not-found") return status;
  }
  const page = idx.get(fig.page);
  if (page && containsNumber(page.raw, fig.value)) return "number-found";
  return "not-found";
}

export function verifyFinancials(fin: Financials, pages: PageText[]) {
  const idx = index(pages);
  let usable = 0;
  for (const f of fin.figures) {
    f.check = verifyFigure(f, idx);
    if (f.check !== "not-found") usable++;
  }
  return { checked: fin.figures.length, usable };
}

// Comparison quotes come from two reports, so each side is checked against
// its own report's pages. An empty side (page 0, no quote) isn't checked.
export function verifyComparison(c: Comparison, prior: PageText[], current: PageText[]) {
  const priorIdx = index(prior);
  const currentIdx = index(current);
  let checked = 0;
  let matched = 0;

  const check = (s: Side, idx: Index) => {
    if (s.page === 0 && !s.quote.trim()) return;
    checked++;
    s.check = findQuote(idx, s);
    if (s.check !== "not-found") matched++;
  };

  for (const ch of c.changes) {
    check(ch.prior, priorIdx);
    check(ch.current, currentIdx);
  }
  for (const p of c.promises) {
    check(p.prior, priorIdx);
    check(p.current, currentIdx);
  }
  return { checked, matched };
}
