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

// Phrase -> weight. Higher weight = more likely to hold content an investor needs,
// including the statement lines the health scorecard is calculated from.
const SIGNALS: [RegExp, number][] = [
  [/principal risks?/gi, 6],
  [/material uncertainty/gi, 6],
  [/going concern/gi, 5],
  [/emphasis of matter|qualified opinion/gi, 5],
  [/key performance indicators?|\bKPIs?\b/gi, 4],
  [/income statement|statement of comprehensive income|profit and loss/gi, 4],
  [/statement of financial position|balance sheet/gi, 4],
  [/cash flow statement|statement of cash flows/gi, 4],
  [/net cash (from|generated (from|by)|inflow from) operating activities/gi, 5],
  [/weighted average number of (ordinary )?shares/gi, 4],
  [/earnings per share/gi, 3],
  [/dividends? paid/gi, 3],
  [/purchase of property, plant|capital expenditure/gi, 3],
  [/financial highlights|highlights/gi, 3],
  [/business model/gi, 3],
  [/key audit matters?/gi, 3],
  [/related part(y|ies)/gi, 3],
  [/restate(d|ment)/gi, 3],
  [/net debt|borrowings|covenant/gi, 3],
  [/operating profit|profit before tax|EBITDA/gi, 3],
  [/contingent liabilit/gi, 3],
  [/chief executive|chair('|’)?s (statement|letter)/gi, 2],
  [/strategy|strategic/gi, 2],
  [/outlook/gi, 2],
  [/impairment/gi, 2],
  [/revenue|turnover/gi, 2],
  [/auditor/gi, 1],
  [/risk/gi, 1],
];

const PAGE_CHAR_CAP = 6000; // trim very dense pages (e.g. long notes tables)
const TOTAL_CHAR_BUDGET = 150_000; // roughly 40k tokens of input

export function selectPages(pages: PageText[]): PageText[] {
  // Skip blank and image-only pages. Keep short ones: highlights pages are often brief.
  const withText = pages.filter((p) => p.text.length > 40);

  const scored = withText.map((p) => {
    let score = 0;
    for (const [re, weight] of SIGNALS) {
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
    if (used + p.text.length > TOTAL_CHAR_BUDGET) continue;
    if (p.score === 0 && !opening.includes(p)) continue;
    chosen.push(p);
    used += p.text.length;
  }

  return chosen
    .sort((a, b) => a.page - b.page)
    .map(({ page, text }) => ({ page, text }));
}
