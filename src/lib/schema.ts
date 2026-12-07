// The JSON shapes Claude must return. Claude answers through a tool whose
// input is this shape, and conform() repairs anything that doesn't match.
//
// Missing values are expressed without nulls where possible: a figure that
// isn't in the report is simply left out of the list, and an empty side of a
// comparison uses page 0 and an empty quote.

import { METRICS, UNITS } from "./types";
import type { Schema } from "./conform";

const str = { type: "string" };
const int = { type: "integer" };
const num = { type: "number" };
const nullableStr = { anyOf: [{ type: "string" }, { type: "null" }] };
const nullableNum = { anyOf: [{ type: "number" }, { type: "null" }] };
const severity = { type: "string", enum: ["high", "medium", "low"] };
const list = (items: unknown) => ({ type: "array", items });

const obj = (properties: Record<string, unknown>): Schema => ({
  type: "object",
  properties: properties as Record<string, Schema>,
  required: Object.keys(properties),
  additionalProperties: false,
});

const point = obj({ text: str, page: int });
const risk = obj({ title: str, detail: str, severity, page: int, quote: str });

// ---------------------------------------------------------------- the memo

export const memoSchema = obj({
  company: obj({
    name: str,
    sector: str,
    headquarters: str,
    period: str,
    currency: str,
    description: str,
    page: int,
    ticker: str,
    exchange: str,
  }),
  summary: list(point),
  kpis: list(
    obj({
      label: str,
      value: str,
      prior_value: nullableStr,
      change_pct: nullableNum,
      higher_is_better: { type: "boolean" },
      page: int,
      quote: str,
    }),
  ),
  risks: list(risk),
  swot: obj({
    strengths: list(point),
    weaknesses: list(point),
    opportunities: list(point),
    threats: list(point),
  }),
  red_flags: list(risk),
  case_for: list(point),
  case_against: list(point),
  must_believe: list(point),
  if_you_own: list(point),
  watch_next: list(obj({ what: str, why: str, page: int })),
});

const SHARED_RULES = `You are given selected pages of the report. Each page starts with a marker like [PAGE 42]. Use only what those pages say. Never use outside knowledge about the company, and never guess a number.`;

export const MEMO_PROMPT = `You are writing a plain-English briefing on a listed company's annual report for an ordinary person who is thinking about owning its shares. They are smart but not a finance professional.

${SHARED_RULES}

The most important rule: you present facts and balanced analysis. You never tell the reader to buy, sell or hold, never say the shares are a good or bad investment, never predict the share price, and never say the shares are cheap or expensive (you don't know the price). Let the reader decide.

Write plainly. Short sentences. If you must use a finance term, say what it means in the same sentence.

What to produce:
- company: name, sector, headquarters, the reporting period (e.g. "Year ended 31 December 2025"), reporting currency and unit (e.g. "GBP millions"), a two-sentence description of what the company does and how it makes money, ticker (the stock market ticker symbol exactly as the report states it, e.g. "GRG"; "" if the pages don't state one) and exchange (e.g. "London Stock Exchange"; "" if not stated).
- summary: exactly 3 short sentences giving the most important takeaways.
- kpis: 4 to 8 headline figures (revenue, operating or pre-tax profit, margin, cash, net debt, earnings per share, dividend, or the company's own KPIs). value and prior_value are written exactly as the report shows them, with currency and unit (e.g. "£1,204.3m"). change_pct is the percentage change from the prior year if the report states it or both numbers are given; otherwise null. higher_is_better is false for things like net debt or costs.
- risks: the 5 most important risks to the business, ranked, each with one sentence on why it matters to a shareholder.
- swot: 2 to 4 points in each box, each one sentence.
- red_flags: things an ordinary investor should look at closely, explained so a beginner understands why it matters. Look for: going concern or material uncertainty language, auditor changes or a qualified audit opinion, restated past figures, large one-off or "adjusted" items that make profit look better than the statutory figure, related party transactions (deals with directors or their companies), pressure on loan terms (covenants), big write-downs (impairments), a dividend cut, large share issues. Return an empty list if there are none. Never invent red flags to fill the list.
- case_for: the 3 strongest points supporting the business, as a supporter would put them, drawn from the report.
- case_against: the 3 strongest concerns, as a sceptic would put them, drawn from the report.
- must_believe: 2 or 3 things that would have to be true over the next few years for the business to do well, each starting "You'd need to believe that". These are about the business, not the share price.
- if_you_own: 2 to 4 points on what this report means for someone who owns the shares: the dividend (paid, raised, cut, covered), share buybacks or new shares being issued, management's guidance for next year, anything that changes shareholders' rights.
- watch_next: 3 specific things to check in the next set of results, each with what to check and why it matters.

Citations (this matters most):
- Every item has a page number: the [PAGE n] marker of the page the information comes from.
- For kpis, risks and red_flags, quote is a short exact excerpt (5 to 25 words) copied character for character from that page that supports the item. For kpis, the quote must contain the figure itself. Do not paraphrase inside quote. These quotes are checked automatically against the page text.`;

// ---------------------------------------------------------- the accounts

export const financialsSchema = obj({
  currency: str,
  current_year: int,
  figures: list(
    obj({
      metric: { type: "string", enum: [...METRICS] },
      fiscal_year: int,
      value: num,
      unit: { type: "string", enum: [...UNITS] },
      page: int,
      quote: str,
    }),
  ),
});

export const FINANCIALS_PROMPT = `You are copying figures out of a company's annual report accounts into a data table. Accuracy is everything: these numbers are used in calculations, so a wrong number is far worse than a missing one.

${SHARED_RULES}

Return:
- currency: the ISO code of the reporting currency, e.g. "GBP", "USD", "EUR", "PKR".
- current_year: the calendar year in which the latest reporting period ends, e.g. 2025 for a year ending 31 December 2025 or 31 March 2025.
- figures: one entry per metric per year, for the metrics below. Include the latest year and the prior year (most accounts show both). If the report has a multi-year summary (e.g. a "five-year record"), also include the earlier years from it, up to 5 years in total. If a figure isn't on these pages, leave it out. Never estimate or calculate a figure yourself, and never add numbers together, except where noted below.

Metrics (group figures, continuing operations where the report splits them):
- revenue: revenue / turnover.
- operating_profit: statutory (IFRS / reported) operating profit. A loss is a negative number.
- adjusted_operating_profit: the company's own "adjusted" or "underlying" operating profit, only if the report shows one.
- profit_before_tax: statutory profit before tax.
- net_profit: profit for the year attributable to the company's shareholders (owners of the parent).
- operating_cash_flow: net cash generated from operating activities, from the cash flow statement.
- capex: purchase of property, plant and equipment plus purchase of intangible assets, from the cash flow statement. Give it as a positive number. This is the one metric where you may add the two lines together; if you do, quote the larger line.
- cash: cash and cash equivalents at the year end.
- borrowings: total bank loans, bonds and other borrowings at the year end (current plus non-current), NOT including lease liabilities. If the balance sheet shows current and non-current lines separately and no total, you may add them; quote the larger line. If there are none, report 0 only if the report says so.
- lease_liabilities: total lease liabilities at the year end (current plus non-current, same adding rule).
- total_equity: total equity at the year end.
- current_assets: total current assets.
- current_liabilities: total current liabilities (a positive number).
- trade_receivables: trade receivables (money owed by customers).
- finance_costs: finance costs / interest expense from the income statement, as a positive number.
- basic_eps: basic earnings per share (statutory, not adjusted).
- dividend_per_share: total ordinary dividend per share for the year (interim plus final, including a proposed final). Leave out if no dividend is paid.
- shares_in_issue: number of ordinary shares in issue at the year end (excluding treasury shares if stated). Use the weighted average number used for EPS only if the year-end number isn't given.

unit says how to read value:
- For money amounts, the scale the report uses: "units", "thousands", "millions" or "billions" (e.g. a table headed "£m" means "millions"; "£'000" means "thousands").
- For basic_eps and dividend_per_share: "minor_per_share" if in pence or cents, "major_per_share" if in pounds, dollars or euros.
- For shares_in_issue: the scale of the count ("units", "thousands", "millions").

value is the plain number as printed, without commas or currency symbols, negative for a loss or a bracketed figure. For example "£1,204.3m" is value 1204.3 with unit "millions"; "(12.4)p" is value -12.4 with unit "minor_per_share".

Citations: page is the [PAGE n] marker the figure comes from. quote is a short exact excerpt from that page, copied character for character, that contains the figure exactly as printed (e.g. "Revenue 1,204.3 1,136.1"). These are checked automatically.`;

// -------------------------------------------------- year on year comparison

const side = obj({ page: int, quote: str });

export const comparisonSchema = obj({
  prior_period: str,
  headline: str,
  changes: list(
    obj({
      title: str,
      detail: str,
      kind: { type: "string", enum: ["new_risk", "removed_risk", "strategy", "tone", "numbers", "other"] },
      current: side,
      prior: side,
    }),
  ),
  promises: list(
    obj({
      promise: str,
      outcome: { type: "string", enum: ["delivered", "partly", "missed", "not_mentioned", "too_early"] },
      evidence: str,
      prior: side,
      current: side,
    }),
  ),
});

export const COMPARE_PROMPT = `You are comparing two annual reports from the same company, last year's and this year's, for an ordinary person thinking about owning its shares.

Pages from LAST year's report start with markers like [PRIOR PAGE 12]. Pages from THIS year's report start with markers like [CURRENT PAGE 40]. Use only what these pages say. Never use outside knowledge, and never guess.

Never tell the reader to buy, sell or hold. Present what changed and let them judge. Write plainly, in short sentences.

Return:
- prior_period: last year's reporting period as that report states it.
- headline: one sentence on the most important difference between the two reports.
- changes: 4 to 8 meaningful differences, most important first. kind is one of:
  - new_risk: a principal risk that appears this year but not last year.
  - removed_risk: a principal risk that was in last year's report but is gone this year.
  - strategy: a change in strategy, priorities or targets.
  - tone: a clear change in how confident or cautious management sounds (e.g. outlook wording).
  - numbers: a change in how figures are defined or presented (e.g. a new "adjusted" measure, a KPI dropped, a restatement).
  - other: anything else a shareholder should know.
  detail says in one or two sentences what changed and why it might matter.
- promises: up to 8 specific, checkable things last year's report said the company would do or aimed to achieve this year (targets, plans, launches, store openings, cost savings, debt reduction, dividend policy). Skip vague aspirations. For each:
  - promise: what they said, in plain words.
  - outcome: delivered, partly, missed, not_mentioned (this year's pages don't say what happened), or too_early (the target date hasn't arrived).
  - evidence: one sentence on what this year's report says about it. For not_mentioned, say that this year's report doesn't address it in the pages provided.

Citations (this matters most): every change and promise has a prior side and a current side.
- prior.page is the PRIOR PAGE number and prior.quote a short exact excerpt (5 to 25 words) copied character for character from that page.
- current.page is the CURRENT PAGE number and current.quote a short exact excerpt from that page.
- If one side has nothing to cite (a removed_risk has no current side, a new_risk has no prior side, a not_mentioned promise has no current side), use page 0 and quote "".
Quotes are checked automatically against the page text.`;
