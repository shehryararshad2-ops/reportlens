// Runs on the server after Claude answers. Each quote Claude gives is looked
// up in the real page text, so a reader can see which figures are backed by
// the report and which need checking by hand.

import type { CheckStatus, Memo, PageText } from "./types";

// Strip everything that varies between how a PDF stores text and how a
// model copies it out: spacing, case, curly quotes, dash styles.
function normalise(s: string): string {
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

export function verifyMemo(memo: Memo, pages: PageText[]) {
  const byPage = new Map(pages.map((p) => [p.page, normalise(p.text)]));
  let checked = 0;
  let matched = 0;

  const check = (item: { page: number; quote: string }, mustContain?: string) => {
    checked++;
    const q = normalise(item.quote);
    const containsFigure = !mustContain || q.replace(/,/g, "").includes(mustContain);
    let status: CheckStatus = "not-found";

    if (q.length >= 8 && containsFigure) {
      if (byPage.get(item.page)?.includes(q)) {
        status = "matched";
      } else {
        for (const [page, text] of byPage) {
          if (text.includes(q)) {
            item.page = page;
            status = "page-corrected";
            break;
          }
        }
      }
    }
    if (status !== "not-found") matched++;
    return status;
  };

  for (const k of memo.kpis) k.check = check(k, digitsOf(k.value));
  for (const r of memo.risks) r.check = check(r);
  for (const f of memo.red_flags) f.check = check(f);
  // Scorecard inputs: the quote must contain the number itself.
  for (const fig of Object.values(memo.figures ?? {})) {
    if (fig) fig.check = check(fig, String(Math.abs(fig.value)));
  }

  return { checked, matched };
}
