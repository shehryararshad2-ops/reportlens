# ReportLens

Upload a company's annual report and get a plain-English briefing for ordinary investors: what the company does, a health check (profitability, debt, cash generation, dividend safety, dilution) calculated in code from the report's own figures, the case for and against, key figures, top risks, red flags, a SWOT and what to watch at the next results. Every point carries the page it came from, and every quoted figure is checked against the report text.

**Live demo:** https://reportlens-rosy.vercel.app

![Sample memo](docs/sample-memo.png)

## Why I built it

A first-pass read of an annual report is one of the first jobs a junior analyst gets in consulting or diligence work. It's slow, and the output is only useful if every figure can be traced back to the source. I wanted to see how far AI could take that first pass, and, more importantly, where it goes wrong.

## How it works

1. **The browser reads the PDF.** Text is extracted page by page on the user's device with pdf.js. The file itself is never uploaded.
2. **The relevant pages are picked.** Annual reports run to 150+ pages, so sending everything would be slow and expensive. Each page is scored on diligence-relevant language (principal risks, going concern, KPIs, financial statements, related parties and so on) and the best pages are kept within a fixed budget of roughly 40k tokens. The opening pages are always kept.
3. **Claude writes the memo.** The selected pages go to the Claude API with page markers. Structured outputs force a fixed JSON shape, so every memo has the same sections. The model must give a page number for every point and an exact quote for every figure and risk.
4. **Every quote is checked.** The server searches for each quote in the real page text (ignoring spacing, case and quote styles). Each item is marked as matched, matched on a different page (reference fixed automatically), or not matched (flagged for checking by hand). For figures, the number itself must appear in the quote.

## Design decisions

- **Citations over confidence.** AI summaries are only useful in finance if you can check them. Page references and automatic quote matching are the core feature, not an extra.
- **Page selection in the browser.** Cuts cost per report and avoids hosting limits on large uploads.
- **Honest failure.** Unmatched quotes are shown, not hidden. The memo footer states how many items matched.
- **Sample mode.** A clearly fictional sample memo lets anyone see the output without spending API credit.

## Testing log

| Report | Pages | Pages read | Quotes matched | Errors found by hand | Notes |
|---|---|---|---|---|---|
| _Company, year_ | | | _x/y_ | | |

## Run it yourself

```bash
npm install
cp .env.example .env.local   # add your ANTHROPIC_API_KEY
npm run dev
```

Open http://localhost:3000.

### Deploy to Vercel

1. Import this repo at vercel.com/new.
2. Add the environment variable `ANTHROPIC_API_KEY`. Optionally add `ACCESS_CODE` so only people you give the code to can run analyses.
3. Deploy.

Set a monthly spend limit in the Anthropic console so a public demo can't run up a bill.

## Limitations

- Scanned reports (images of pages) aren't supported, since there's no text to read.
- Only the selected pages are read, so something buried in an unselected note can be missed.
- Matching checks that a quote exists on the page, not that the model interpreted it correctly. A human still needs to review the memo.

## Built with

Next.js, Tailwind CSS, pdf.js, and the Claude API. Built with the help of an AI coding assistant; product, design and testing decisions are my own.
