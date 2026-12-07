# ReportLens

Upload a company's annual report and get a plain-English briefing for ordinary investors: a ten-point health check, the share price in context, five-year trends, red flags, the case for and against, what changed since last year and whether last year's promises were kept. Every point carries the page it came from, every figure is checked against the report text, and all the maths is done in code rather than by the AI.

ReportLens gives facts and analysis, never buy or sell recommendations.

**Live demo:** https://reportlens-rosy.vercel.app

![Sample memo](docs/sample-memo.png)

## Why I built it

Anyone can paste an annual report into a chatbot and get a summary. The summary isn't the hard part. What an ordinary investor can't easily get is numbers they can trust, worked out the same way every time, in context: against the share price, against previous years and against what management promised. ReportLens is built around that: the AI reads and explains, but the figures are verified against the report and the ratios are calculated by code.

## How it works

1. **The browser reads the PDF.** Text is extracted page by page on the user's device with pdf.js. The file itself is never uploaded.
2. **The relevant pages are picked.** Annual reports run to 150+ pages, so sending everything would be slow and expensive. Each page is scored on diligence-relevant language (principal risks, going concern, KPIs, financial statements, related parties and so on) and the best pages are kept within a fixed budget of roughly 40k tokens. The opening pages are always kept.
3. **Two Claude calls run side by side.** One writes the plain-English analysis (summary, case for and against, red flags, what it means for owners, what to watch). The other copies 18 raw figures out of the accounts (revenue, operating profit, cash flow, borrowings, earnings and dividend per share, shares in issue and so on) for up to five years, each with its unit, page and an exact quote. Structured outputs force a fixed JSON shape.
4. **Every quote and figure is checked.** The server searches for each quote in the real page text (ignoring spacing, case and quote styles). A figure is only used if the number itself is found in the report; figures that can't be found are left out of every calculation, and the page says how many.
5. **The maths is done in code.** `src/lib/finance.ts` converts units (millions, pence) and calculates the health check (margin, growth, cash conversion, free cash flow, net debt, interest cover, current ratio, dividend cover, dilution), the trends and the red flags that come from the numbers. Every colour follows a fixed rule that's shown to the reader, with the inputs and their pages.
6. **The share price is fetched live.** With an Alpha Vantage key, the server finds the listing and its latest closing price (London prices in pence are converted to pounds). The valuation panel then shows market value, P/E, earnings yield, dividend yield and price to book. Readers can pick a different listing or type the price in.
7. **Optional: last year's report.** Add it and a separate call compares the two reports: new and dropped risks, changes in tone and strategy, and a promises tracker that checks last year's stated plans against this year's results. Quotes from each report are checked against that report.

## Design decisions

- **Citations over confidence.** AI summaries are only useful in finance if you can check them. Page references and automatic quote matching are the core feature, not an extra.
- **Page selection in the browser.** Cuts cost per report and avoids hosting limits on large uploads.
- **AI reads, code calculates.** Language models are good at finding and explaining things in a long document and bad at reliable arithmetic. So the AI only copies figures out; ReportLens does every sum, and the same figures always give the same answers.
- **Facts, not advice.** The prompts forbid buy, sell or hold language and price predictions. The scorecard describes the business; the valuation panel describes the price. The reader decides.
- **Honest failure.** Unmatched quotes are shown, not hidden. Figures that can't be found in the report are excluded from calculations, and the page says so.
- **Plain English.** Over 30 finance terms carry a hand-written explanation that appears on tap or hover, so the meanings are always right.
- **Sample mode.** A clearly fictional sample lets anyone see the output without spending API credit.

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

Open http://localhost:3000. Run the calculation tests with `npm test`.

### Deploy to Vercel

1. Import this repo at vercel.com/new.
2. Add the environment variable `ANTHROPIC_API_KEY`. Optionally add `ALPHA_VANTAGE_API_KEY` for live share prices, and `ACCESS_CODE` so only people you give the code to can run analyses.
3. Deploy.

Set a monthly spend limit in the Anthropic console so a public demo can't run up a bill.

## Limitations

- Scanned reports (images of pages) aren't supported, since there's no text to read.
- Only the selected pages are read, so something buried in an unselected note can be missed.
- Matching checks that a quote exists on the page, not that the model interpreted it correctly. A human still needs to review the memo.
- The health check uses simple, general rules of thumb. Normal levels vary by industry (supermarkets run on thin margins, for example), and the explanations say so.
- The free Alpha Vantage plan allows 25 price lookups a day and gives end-of-day prices. After that, readers type the price in.
- Ratios need the share price and the accounts in the same currency. When they differ (e.g. a company reporting in dollars but listed in London), the reader is asked to type the price in the reporting currency.

## Built with

Next.js, Tailwind CSS, pdf.js, and the Claude API. Built with the help of an AI coding assistant; product, design and testing decisions are my own.
