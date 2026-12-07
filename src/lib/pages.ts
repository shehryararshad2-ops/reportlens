// Runs in the browser: reads the PDF's text page by page, then picks the
// pages most worth sending to the AI. Annual reports run to 150+ pages, so
// sending everything would be slow and expensive. Most of the substance sits
// in the highlights, strategy, risk, audit and financial statement pages.

import type { PageText } from "./types";

export async function extractPages(
  file: File,
  onProgress: (done: number, total: number) => void,
): Promise<PageText[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data }).promise;
  const pages: PageText[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    let text = "";
    for (const item of content.items) {
      if ("str" in item) {
        text += item.str + (item.hasEOL ? "\n" : " ");
      }
    }
    pages.push({ page: i, text: text.replace(/[ \t]+/g, " ").trim() });
    onProgress(i, doc.numPages);
  }
  return pages;
}

// Phrase -> weight. Higher weight = more likely to hold content worth reading.
type Signals = [RegExp, number][];

export const MEMO_SIGNALS: Signals = [
  [/principal risks?/gi, 6],
  [/material uncertainty/gi, 6],
  [/going concern/gi, 5],
  [/emphasis of matter|qualified opinion/gi, 5],
  [/key performance indicators?|\bKPIs?\b/gi, 4],
  [/income statement|statement of comprehensive income|profit and loss/gi, 4],
  [/statement of financial position|balance sheet/gi, 4],
  [/cash flow statement|statement of cash flows/gi, 4],
  [/five[- ]year (summary|record|review)|financial record|historical summary/gi, 5],
  [/earnings per share/gi, 3],
  [/dividends? per share|final dividend|interim dividend/gi, 3],
  [/ordinary shares in issue|share capital|number of shares/gi, 3],
  [/financial highlights|highlights/gi, 3],
  [/business model/gi, 3],
  [/key audit matters?/gi, 3],
  [/related part(y|ies)/gi, 3],
  [/restate(d|ment)/gi, 3],
  [/net debt|borrowings|covenant/gi, 3],
  [/operating profit|profit before tax|EBITDA/gi, 3],
  [/contingent liabilit/gi, 3],
  [/share buy-?back|capital allocation/gi, 2],
  [/chief executive|chair('|’)?s (statement|letter)/gi, 2],
  [/strategy|strategic/gi, 2],
  [/outlook|guidance/gi, 2],
  [/impairment/gi, 2],
  [/revenue|turnover/gi, 2],
  [/auditor/gi, 1],
  [/risk/gi, 1],
];

// For comparing two years: what management promised, and what happened.
export const PROMISE_SIGNALS: Signals = [
  [/principal risks?/gi, 5],
  [/outlook|guidance|looking ahead|current trading/gi, 5],
  [/\btargets?\b|ambition|\baim(s|ing)? to\b|we (will|expect|plan|intend)/gi, 4],
  [/priorit(y|ies)|strategic (objectives|pillars|progress)/gi, 4],
  [/chief executive|chair('|’)?s (statement|letter)/gi, 4],
  [/key performance indicators?|\bKPIs?\b/gi, 3],
  [/medium[- ]term|by (20\d\d|the end of)/gi, 3],
  [/financial highlights|highlights|our year/gi, 3],
  [/strategy|strategic/gi, 2],
  [/new risk|emerging risk|risk (removed|no longer)/gi, 3],
  [/dividend policy|capital allocation/gi, 2],
];

const PAGE_CHAR_CAP = 6000; // trim very dense pages (e.g. long notes tables)
export const MEMO_BUDGET = 150_000; // roughly 40k tokens of input
export const COMPARE_BUDGET = 70_000; // per report, when comparing two years

export function selectPages(pages: PageText[], signals: Signals = MEMO_SIGNALS, budget = MEMO_BUDGET): PageText[] {
  // Skip blank and image-only pages. Keep short ones: highlights pages are often brief.
  const withText = pages.filter((p) => p.text.length > 40);

  const scored = withText.map((p) => {
    let score = 0;
    for (const [re, weight] of signals) {
      const hits = p.text.match(re)?.length ?? 0;
      score += Math.min(hits, 4) * weight;
    }
    return { ...p, text: p.text.slice(0, PAGE_CHAR_CAP), score };
  });

  // Always keep the opening pages: they usually say what the company is.
  const opening = scored.slice(0, 4);
  const rest = scored.slice(4).sort((a, b) => b.score - a.score);

  const chosen: typeof scored = [];
  let used = 0;
  for (const p of [...opening, ...rest]) {
    if (used + p.text.length > budget) continue;
    if (p.score === 0 && !opening.includes(p)) continue;
    chosen.push(p);
    used += p.text.length;
  }

  return chosen
    .sort((a, b) => a.page - b.page)
    .map(({ page, text }) => ({ page, text }));
}
