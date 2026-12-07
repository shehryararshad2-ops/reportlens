// All the investing maths. Everything here is plain code working on figures
// that were matched to the report, so the same report always gives the same
// answers and every number can be traced to a page.

import type { Figure, Financials, Metric } from "./types";

export type Status = "good" | "watch" | "concern" | "neutral" | "unknown";

// A figure converted to a plain number: money in whole currency units,
// per-share amounts in major units (pounds, not pence), share counts as a count.
export type Value = { value: number; page: number; year: number };

export type Table = {
  currency: string;
  years: number[]; // ascending
  current: number;
  prior: number;
  get: (metric: Metric, year: number) => Value | undefined;
  left_out: number; // figures that couldn't be matched to the report
};

const SCALE: Record<string, number> = {
  units: 1,
  thousands: 1e3,
  millions: 1e6,
  billions: 1e9,
};

const PER_SHARE: Metric[] = ["basic_eps", "dividend_per_share"];

export function normaliseFigure(f: Figure): number | null {
  if (!Number.isFinite(f.value)) return null;
  const perShare = PER_SHARE.includes(f.metric);
  if (perShare) {
    if (f.unit === "minor_per_share") return f.value / 100;
    if (f.unit === "major_per_share") return f.value;
    return null; // a per-share figure given as a money scale makes no sense
  }
  const scale = SCALE[f.unit];
  if (scale === undefined) return null; // a money figure given as per-share
  return f.value * scale;
}

const POSITIVE_ONLY: Metric[] = ["capex", "finance_costs", "current_liabilities", "shares_in_issue"];

export function buildTable(fin: Financials): Table {
  const usable = fin.figures.filter((f) => f.check !== "not-found");
  const map = new Map<string, Value>();
  for (const f of usable) {
    const key = `${f.metric}:${f.fiscal_year}`;
    if (map.has(key)) continue; // first matched figure wins
    let v = normaliseFigure(f);
    if (v === null) continue;
    if (POSITIVE_ONLY.includes(f.metric)) v = Math.abs(v);
    map.set(key, { value: v, page: f.page, year: f.fiscal_year });
  }
  const years = [...new Set([...map.values()].map((v) => v.year))].sort((a, b) => a - b);
  const current = years.includes(fin.current_year) ? fin.current_year : (years.at(-1) ?? fin.current_year);
  return {
    currency: (fin.currency || "").toUpperCase(),
    years,
    current,
    prior: current - 1,
    get: (metric, year) => map.get(`${metric}:${year}`),
    left_out: fin.figures.length - usable.length,
  };
}

// ------------------------------------------------------------ formatting

const SYMBOL: Record<string, string> = { GBP: "£", USD: "$", EUR: "€", PKR: "Rs ", INR: "₹", JPY: "¥" };

export function money(v: number, currency: string): string {
  const sym = SYMBOL[currency] ?? `${currency} `;
  const sign = v < 0 ? "−" : "";
  const a = Math.abs(v);
  let body: string;
  if (a >= 1e9) body = `${(a / 1e9).toFixed(a >= 1e11 ? 0 : 2)}bn`;
  else if (a >= 1e6) body = `${(a / 1e6).toFixed(1)}m`;
  else if (a >= 1e3) body = `${(a / 1e3).toFixed(1)}k`;
  else body = a.toFixed(0);
  return `${sign}${sym}${body}`;
}

// Per-share amounts: GBP shown in pence, USD/EUR in cents below 1 unit.
export function perShare(v: number, currency: string): string {
  const sign = v < 0 ? "−" : "";
  const a = Math.abs(v);
  if (currency === "GBP") return `${sign}${(a * 100).toFixed(1)}p`;
  if ((currency === "USD" || currency === "EUR") && a < 1) return `${sign}${(a * 100).toFixed(1)}c`;
  const sym = SYMBOL[currency] ?? `${currency} `;
  return `${sign}${sym}${a.toFixed(2)}`;
}

export const pct = (v: number, dp = 1) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v * 100).toFixed(dp)}%`;
export const pctPlain = (v: number, dp = 1) => `${v < 0 ? "−" : ""}${Math.abs(v * 100).toFixed(dp)}%`;
export const times = (v: number) => `${v.toFixed(1)}×`;

// --------------------------------------------------------- the scorecard

export type Input = { label: string; value: string; page: number; year: number };

export type Check = {
  id: string;
  question: string; // what an ordinary investor wants to know
  measure: string; // the name of the number, e.g. "Operating margin"
  value: string; // the headline number
  prior?: string; // last year's, for comparison
  status: Status;
  verdict: string; // a short label, e.g. "Improving"
  explanation: string; // plain-English sentence generated from the numbers
  rule: string; // how the colour was decided
  inputs: Input[];
};

type Ctx = { t: Table; y: number; p: number; cur: string };

function inp(t: Table, label: string, metric: Metric, year: number, fmt: (v: number) => string): Input | null {
  const v = t.get(metric, year);
  return v ? { label: `${label} (${year})`, value: fmt(v.value), page: v.page, year } : null;
}

function unknown(id: string, question: string, measure: string, missing: string): Check {
  return {
    id,
    question,
    measure,
    value: "—",
    status: "unknown",
    verdict: "Not enough data",
    explanation: `Couldn’t work this out: ${missing} wasn’t found in the pages read, or couldn’t be matched to the report.`,
    rule: "",
    inputs: [],
  };
}

const ratio = (a?: Value, b?: Value) => (a && b && b.value !== 0 ? a.value / b.value : null);

function profitCheck({ t, y, p, cur }: Ctx): Check {
  const id = "profit";
  const q = "Is it making a profit?";
  const now = t.get("net_profit", y) ?? t.get("profit_before_tax", y);
  const usedNet = Boolean(t.get("net_profit", y));
  const metric: Metric = usedNet ? "net_profit" : "profit_before_tax";
  const label = usedNet ? "Profit for shareholders" : "Profit before tax";
  if (!now) return unknown(id, q, "Profit", "the profit for the year");
  const before = t.get(metric, p);
  const m = (v: number) => money(v, cur);

  let status: Status;
  let verdict: string;
  let explanation: string;
  if (now.value <= 0) {
    status = "concern";
    verdict = "Loss-making";
    explanation = `The company made a loss of ${m(Math.abs(now.value))} this year.`;
  } else if (before && before.value > 0 && now.value < before.value * 0.9) {
    status = "watch";
    verdict = "Profitable, but down";
    explanation = `Profitable, but profit fell ${pctPlain(1 - now.value / before.value)} from ${m(before.value)} to ${m(now.value)}.`;
  } else if (before && before.value <= 0) {
    status = "good";
    verdict = "Back in profit";
    explanation = `Made ${m(now.value)} profit after a loss of ${m(Math.abs(before.value))} the year before.`;
  } else {
    status = "good";
    verdict = before ? "Profitable and steady or growing" : "Profitable";
    explanation = before
      ? `Made ${m(now.value)} profit, compared with ${m(before.value)} the year before.`
      : `Made ${m(now.value)} profit this year.`;
  }
  return {
    id,
    question: q,
    measure: label,
    value: m(now.value),
    prior: before ? m(before.value) : undefined,
    status,
    verdict,
    explanation,
    rule: "Green if profitable and not down more than 10% on last year. Amber if profit fell more than 10%. Red if it made a loss.",
    inputs: [inp(t, label, metric, y, m), inp(t, label, metric, p, m)].filter(Boolean) as Input[],
  };
}

function marginCheck({ t, y, p, cur }: Ctx): Check {
  const id = "margin";
  const q = "How much of each £1 of sales does it keep as profit?";
  const qx = cur === "GBP" ? q : q.replace("£1", "1 unit");
  const mNow = ratio(t.get("operating_profit", y), t.get("revenue", y));
  if (mNow === null) return unknown(id, qx, "Operating margin", "operating profit or revenue");
  const mBefore = ratio(t.get("operating_profit", p), t.get("revenue", p));
  const pence = (mNow * 100).toFixed(1);
  const keep = cur === "GBP" ? `${pence}p of every £1` : `${pence}% of every sale`;

  let status: Status;
  let verdict: string;
  let change = "";
  if (mNow <= 0) {
    status = "concern";
    verdict = "Losing money on its operations";
  } else if (mBefore !== null && mBefore > 0 && mNow < mBefore * 0.9) {
    status = "watch";
    verdict = "Shrinking";
  } else if (mBefore !== null && mNow > mBefore * 1.05) {
    status = "good";
    verdict = "Improving";
  } else {
    status = "good";
    verdict = mBefore !== null ? "Stable" : "Positive";
  }
  if (mBefore !== null) {
    const diff = (mNow - mBefore) * 100;
    change = ` Last year it was ${pctPlain(mBefore)}, so that’s ${Math.abs(diff) < 0.05 ? "about the same" : `${Math.abs(diff).toFixed(1)} percentage points ${diff > 0 ? "higher" : "lower"}`}.`;
  }
  const m = (v: number) => money(v, cur);
  return {
    id,
    question: qx,
    measure: "Operating margin",
    value: pctPlain(mNow),
    prior: mBefore !== null ? pctPlain(mBefore) : undefined,
    status,
    verdict,
    explanation:
      mNow > 0
        ? `After running costs it keeps ${keep} of sales as operating profit.${change} Normal levels differ a lot by industry: supermarkets run on a few percent, software firms on 20% or more.`
        : `Its running costs were bigger than its sales, so it made an operating loss.${change}`,
    rule: "Green if positive and not down by more than a tenth of last year’s level (e.g. from 10% to below 9%). Amber if it fell by more than that. Red if negative.",
    inputs: [
      inp(t, "Operating profit", "operating_profit", y, m),
      inp(t, "Revenue", "revenue", y, m),
      inp(t, "Operating profit", "operating_profit", p, m),
      inp(t, "Revenue", "revenue", p, m),
    ].filter(Boolean) as Input[],
  };
}

function growthCheck({ t, y, p, cur }: Ctx): Check {
  const id = "growth";
  const q = "Are sales growing?";
  const now = t.get("revenue", y);
  const before = t.get("revenue", p);
  if (!now || !before || before.value <= 0) return unknown(id, q, "Revenue growth", "this year’s and last year’s revenue");
  const g = now.value / before.value - 1;
  const first = t.years.find((yr) => yr < p && (t.get("revenue", yr)?.value ?? 0) > 0);
  let longer = "";
  if (first !== undefined) {
    const n = y - first;
    const cagr = Math.pow(now.value / t.get("revenue", first)!.value, 1 / n) - 1;
    longer = ` Over ${n} years it has grown by ${pctPlain(cagr)} a year on average.`;
  }
  const status: Status = g > 0.02 ? "good" : g >= -0.02 ? "watch" : "concern";
  const verdict = g > 0.02 ? "Growing" : g >= -0.02 ? "Flat" : "Shrinking";
  const m = (v: number) => money(v, cur);
  return {
    id,
    question: q,
    measure: "Revenue growth",
    value: pct(g),
    status,
    verdict,
    explanation: `Sales went from ${m(before.value)} to ${m(now.value)}.${longer} Growth that only matches price rises (inflation) means it isn’t really selling more.`,
    rule: "Green if sales grew more than 2%. Amber if within 2% either way. Red if they fell more than 2%.",
    inputs: [inp(t, "Revenue", "revenue", y, m), inp(t, "Revenue", "revenue", p, m)].filter(Boolean) as Input[],
  };
}

function cashCheck({ t, y, cur }: Ctx): Check {
  const id = "cash";
  const q = "Does profit turn into real cash?";
  const ocf = t.get("operating_cash_flow", y);
  const op = t.get("operating_profit", y);
  if (!ocf) return unknown(id, q, "Cash conversion", "cash generated from operations");
  const m = (v: number) => money(v, cur);
  const inputs = [inp(t, "Cash from operations", "operating_cash_flow", y, m), inp(t, "Operating profit", "operating_profit", y, m)].filter(Boolean) as Input[];
  if (ocf.value <= 0) {
    return {
      id,
      question: q,
      measure: "Cash from operations",
      value: m(ocf.value),
      status: "concern",
      verdict: "Burning cash",
      explanation: `Its day-to-day business used ${m(Math.abs(ocf.value))} more cash than it brought in.`,
      rule: "Red when cash from operations is negative.",
      inputs,
    };
  }
  if (!op || op.value <= 0) {
    return {
      id,
      question: q,
      measure: "Cash from operations",
      value: m(ocf.value),
      status: "neutral",
      verdict: "Cash positive",
      explanation: `The business brought in ${m(ocf.value)} of cash from its operations, but it made no operating profit to compare that with.`,
      rule: "Can’t compare with profit when there is no operating profit.",
      inputs,
    };
  }
  const conv = ocf.value / op.value;
  const status: Status = conv >= 0.9 ? "good" : conv >= 0.6 ? "watch" : "concern";
  return {
    id,
    question: q,
    measure: "Cash conversion",
    value: `${(conv * 100).toFixed(0)}%`,
    status,
    verdict: conv >= 0.9 ? "Strong" : conv >= 0.6 ? "Patchy" : "Weak",
    explanation: `${
      cur === "GBP"
        ? `For every £1 of operating profit, the business brought in ${(conv * 100).toFixed(0)}p of actual cash`
        : `The business brought in cash equal to ${(conv * 100).toFixed(0)}% of its operating profit`
    } (${m(ocf.value)} against ${m(op.value)} of profit). Profit can be flattered by accounting; cash is harder to fake.`,
    rule: "Green if operating cash is at least 90% of operating profit. Amber from 60% to 90%. Red below 60%.",
    inputs,
  };
}

function fcfCheck({ t, y, p, cur }: Ctx): Check {
  const id = "fcf";
  const q = "Is cash left over after investing in the business?";
  const ocf = t.get("operating_cash_flow", y);
  const capex = t.get("capex", y);
  if (!ocf || !capex) return unknown(id, q, "Free cash flow", "cash from operations or investment spending");
  const fcf = ocf.value - capex.value;
  const ocfP = t.get("operating_cash_flow", p);
  const capexP = t.get("capex", p);
  const fcfP = ocfP && capexP ? ocfP.value - capexP.value : null;
  const m = (v: number) => money(v, cur);
  return {
    id,
    question: q,
    measure: "Free cash flow",
    value: m(fcf),
    prior: fcfP !== null ? m(fcfP) : undefined,
    status: fcf > 0 ? "good" : "concern",
    verdict: fcf > 0 ? "Positive" : "Negative",
    explanation:
      fcf > 0
        ? `After paying for new equipment, stores and software (${m(capex.value)}), ${m(fcf)} of cash was left. This is the money available for dividends, buybacks or paying down debt.`
        : `Investment spending (${m(capex.value)}) was more than the cash the business brought in, leaving a shortfall of ${m(Math.abs(fcf))}. That gap has to be covered by cash reserves or borrowing. It can be fine if the investment is for growth.`,
    rule: "Green if positive, red if negative. Calculated as cash from operations minus investment spending (capex).",
    inputs: [inp(t, "Cash from operations", "operating_cash_flow", y, m), inp(t, "Investment spending", "capex", y, m)].filter(Boolean) as Input[],
  };
}

function debtCheck({ t, y, cur }: Ctx): Check {
  const id = "debt";
  const q = "How much does it owe?";
  const debt = t.get("borrowings", y);
  const cash = t.get("cash", y);
  if (!debt || !cash) return unknown(id, q, "Net debt", "borrowings or cash");
  const net = debt.value - cash.value;
  const op = t.get("operating_profit", y);
  const leases = t.get("lease_liabilities", y);
  const m = (v: number) => money(v, cur);
  const leaseNote = leases && leases.value > 0 ? ` It also has ${m(leases.value)} of lease commitments (mostly rent), which aren’t counted here.` : "";
  const inputs = [
    inp(t, "Borrowings", "borrowings", y, m),
    inp(t, "Cash", "cash", y, m),
    inp(t, "Operating profit", "operating_profit", y, m),
    inp(t, "Lease liabilities", "lease_liabilities", y, m),
  ].filter(Boolean) as Input[];

  if (net <= 0) {
    return {
      id,
      question: q,
      measure: "Net cash",
      value: m(-net),
      status: "good",
      verdict: "More cash than debt",
      explanation: `It holds ${m(cash.value)} of cash against ${m(debt.value)} of borrowings, so it has ${m(-net)} more cash than debt.${leaseNote}`,
      rule: "Green when cash is greater than borrowings.",
      inputs,
    };
  }
  if (!op || op.value <= 0) {
    return {
      id,
      question: q,
      measure: "Net debt",
      value: m(net),
      status: "concern",
      verdict: "Debt with no operating profit",
      explanation: `It owes ${m(net)} more than it holds in cash, and made no operating profit this year to pay it down from.${leaseNote}`,
      rule: "Red when there is net debt and no operating profit.",
      inputs,
    };
  }
  const yrs = net / op.value;
  const status: Status = yrs < 2 ? "good" : yrs <= 4 ? "watch" : "concern";
  return {
    id,
    question: q,
    measure: "Net debt",
    value: m(net),
    status,
    verdict: yrs < 2 ? "Manageable" : yrs <= 4 ? "Significant" : "Heavy",
    explanation: `Borrowings minus cash come to ${m(net)}, which is ${yrs.toFixed(1)} years of this year’s operating profit.${leaseNote}`,
    rule: "Green if net debt is under 2 years of operating profit. Amber from 2 to 4 years. Red above 4.",
    inputs,
  };
}

function interestCheck({ t, y, cur }: Ctx): Check {
  const id = "interest";
  const q = "Can it easily pay the interest on its debts?";
  const op = t.get("operating_profit", y);
  const fc = t.get("finance_costs", y);
  if (!op || !fc) return unknown(id, q, "Interest cover", "operating profit or finance costs");
  const m = (v: number) => money(v, cur);
  const inputs = [inp(t, "Operating profit", "operating_profit", y, m), inp(t, "Finance costs", "finance_costs", y, m)].filter(Boolean) as Input[];
  if (fc.value === 0) {
    return { id, question: q, measure: "Interest cover", value: "No interest", status: "good", verdict: "No interest costs", explanation: "It reported no finance costs.", rule: "", inputs };
  }
  const cover = op.value / fc.value;
  const status: Status = cover >= 5 ? "good" : cover >= 2 ? "watch" : "concern";
  return {
    id,
    question: q,
    measure: "Interest cover",
    value: cover > 0 ? times(cover) : "Not covered",
    status,
    verdict: cover >= 5 ? "Comfortable" : cover >= 2 ? "Adequate" : "Stretched",
    explanation:
      cover > 0
        ? `Operating profit (${m(op.value)}) covers its interest bill (${m(fc.value)}) ${cover.toFixed(1)} times over.`
        : `It made an operating loss, so profit didn’t cover its ${m(fc.value)} interest bill at all.`,
    rule: "Green if profit covers interest 5 times or more. Amber from 2 to 5 times. Red below 2.",
    inputs,
  };
}

function liquidityCheck({ t, y, cur }: Ctx): Check {
  const id = "liquidity";
  const q = "Can it pay the bills due in the next year?";
  const r = ratio(t.get("current_assets", y), t.get("current_liabilities", y));
  if (r === null) return unknown(id, q, "Current ratio", "current assets or current liabilities");
  const m = (v: number) => money(v, cur);
  const status: Status = r >= 1.2 ? "good" : r >= 0.8 ? "watch" : "concern";
  return {
    id,
    question: q,
    measure: "Current ratio",
    value: times(r),
    status,
    verdict: r >= 1.2 ? "Comfortable" : r >= 0.8 ? "Tight" : "Short",
    explanation: `Its short-term assets (cash, stock, money owed to it) are ${r.toFixed(2)} times the bills it must pay within a year. Shops and restaurants often run below 1 because customers pay straight away, so a low figure isn’t always a problem.`,
    rule: "Green at 1.2 or above. Amber from 0.8 to 1.2. Red below 0.8.",
    inputs: [inp(t, "Current assets", "current_assets", y, m), inp(t, "Current liabilities", "current_liabilities", y, m)].filter(Boolean) as Input[],
  };
}

function dividendCheck({ t, y, p, cur }: Ctx): Check {
  const id = "dividend";
  const q = "Is the dividend paid out of profit?";
  const dps = t.get("dividend_per_share", y);
  const eps = t.get("basic_eps", y);
  const ps = (v: number) => perShare(v, cur);
  if (!dps || dps.value === 0) {
    return {
      id,
      question: q,
      measure: "Dividend",
      value: "None found",
      status: "neutral",
      verdict: "No dividend found",
      explanation: "No dividend per share was found in the pages read. Some companies pay none and reinvest instead.",
      rule: "",
      inputs: [],
    };
  }
  if (!eps) return unknown(id, q, "Dividend cover", "earnings per share");
  const cover = eps.value / dps.value;
  const dpsP = t.get("dividend_per_share", p);
  const trend = dpsP && dpsP.value > 0 ? ` The dividend was ${ps(dpsP.value)} last year, so it ${dps.value > dpsP.value ? "went up" : dps.value < dpsP.value ? "was cut" : "stayed the same"}.` : "";
  const status: Status = cover >= 1.5 ? "good" : cover >= 1 ? "watch" : "concern";
  return {
    id,
    question: q,
    measure: "Dividend cover",
    value: cover > 0 ? times(cover) : "Not covered",
    prior: undefined,
    status,
    verdict: cover >= 1.5 ? "Well covered" : cover >= 1 ? "Just covered" : "Not covered by profit",
    explanation: `It paid ${ps(dps.value)} a share and earned ${ps(eps.value)} a share, so profit covers the dividend ${cover > 0 ? `${cover.toFixed(1)} times` : "not at all"}.${trend} A dividend paid from more than the company earns can’t last unless profits rise.`,
    rule: "Green if earnings cover the dividend 1.5 times or more. Amber from 1 to 1.5. Red below 1.",
    inputs: [inp(t, "Dividend per share", "dividend_per_share", y, ps), inp(t, "Earnings per share", "basic_eps", y, ps), inp(t, "Dividend per share", "dividend_per_share", p, ps)].filter(Boolean) as Input[],
  };
}

function dilutionCheck({ t, y, p }: Ctx): Check {
  const id = "dilution";
  const q = "Is your slice of the company being shrunk?";
  const now = t.get("shares_in_issue", y);
  const before = t.get("shares_in_issue", p);
  if (!now || !before || before.value <= 0) return unknown(id, q, "Share count", "the number of shares at both year ends");
  const ch = now.value / before.value - 1;
  const count = (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(2)}bn` : `${(v / 1e6).toFixed(1)}m`);
  const status: Status = ch <= 0.01 ? "good" : ch <= 0.05 ? "watch" : "concern";
  return {
    id,
    question: q,
    measure: "Change in shares",
    value: pct(ch),
    status,
    verdict: ch < -0.001 ? "Shares bought back" : ch <= 0.01 ? "Stable" : ch <= 0.05 ? "Some new shares" : "Many new shares",
    explanation:
      ch < -0.001
        ? `The number of shares fell from ${count(before.value)} to ${count(now.value)}, so each remaining share owns a slightly bigger slice of the company.`
        : ch <= 0.01
          ? `The number of shares barely changed (${count(before.value)} to ${count(now.value)}).`
          : `The company issued new shares (${count(before.value)} to ${count(now.value)}), so each existing share now owns a smaller slice.`,
    rule: "Green if shares grew 1% or less. Amber from 1% to 5%. Red above 5%.",
    inputs: [inp(t, "Shares in issue", "shares_in_issue", y, count), inp(t, "Shares in issue", "shares_in_issue", p, count)].filter(Boolean) as Input[],
  };
}

export function scorecard(t: Table): Check[] {
  const ctx: Ctx = { t, y: t.current, p: t.prior, cur: t.currency };
  return [
    profitCheck(ctx),
    marginCheck(ctx),
    growthCheck(ctx),
    cashCheck(ctx),
    fcfCheck(ctx),
    debtCheck(ctx),
    interestCheck(ctx),
    liquidityCheck(ctx),
    dividendCheck(ctx),
    dilutionCheck(ctx),
  ];
}

// --------------------------------------------- red flags found by the maths

export type ComputedFlag = { title: string; detail: string; inputs: Input[] };

export function computedFlags(t: Table): ComputedFlag[] {
  const { current: y, prior: p, currency: cur } = t;
  const m = (v: number) => money(v, cur);
  const flags: ComputedFlag[] = [];

  // Money owed by customers growing much faster than sales.
  const rec = t.get("trade_receivables", y);
  const recP = t.get("trade_receivables", p);
  const rev = t.get("revenue", y);
  const revP = t.get("revenue", p);
  if (rec && recP && rev && revP && recP.value > 0 && revP.value > 0) {
    const gRec = rec.value / recP.value - 1;
    const gRev = rev.value / revP.value - 1;
    if (gRec - gRev > 0.1 && rec.value / rev.value > 0.03) {
      flags.push({
        title: "Money owed by customers is growing faster than sales",
        detail: `Trade receivables rose ${pct(gRec)} while revenue rose ${pct(gRev)}. This can mean customers are taking longer to pay, or that sales are being booked before cash comes in. Worth checking why.`,
        inputs: [
          inp(t, "Trade receivables", "trade_receivables", y, m),
          inp(t, "Trade receivables", "trade_receivables", p, m),
          inp(t, "Revenue", "revenue", y, m),
          inp(t, "Revenue", "revenue", p, m),
        ].filter(Boolean) as Input[],
      });
    }
  }

  // "Adjusted" profit far above the statutory figure.
  const adj = t.get("adjusted_operating_profit", y);
  const stat = t.get("operating_profit", y);
  if (adj && stat && adj.value > 0 && adj.value - stat.value > Math.max(0.25 * adj.value, 0)) {
    flags.push({
      title: "The company’s “adjusted” profit is much higher than its official profit",
      detail: `Adjusted operating profit is ${m(adj.value)}, against ${m(stat.value)} on the official (statutory) measure, a gap of ${pctPlain((adj.value - stat.value) / adj.value, 0)}. Companies strip out costs they call one-offs; check whether those costs keep coming back each year.`,
      inputs: [inp(t, "Adjusted operating profit", "adjusted_operating_profit", y, m), inp(t, "Operating profit", "operating_profit", y, m)].filter(Boolean) as Input[],
    });
  }

  // Profit up but cash down.
  const ocf = t.get("operating_cash_flow", y);
  const ocfP = t.get("operating_cash_flow", p);
  const opP = t.get("operating_profit", p);
  if (ocf && ocfP && stat && opP && stat.value > opP.value && ocfP.value > 0 && ocf.value < ocfP.value * 0.85) {
    flags.push({
      title: "Profit went up but cash from operations went down",
      detail: `Operating profit rose from ${m(opP.value)} to ${m(stat.value)}, but cash from operations fell from ${m(ocfP.value)} to ${m(ocf.value)}. When profit and cash move in opposite directions, it’s worth finding out why.`,
      inputs: [
        inp(t, "Operating profit", "operating_profit", y, m),
        inp(t, "Operating profit", "operating_profit", p, m),
        inp(t, "Cash from operations", "operating_cash_flow", y, m),
        inp(t, "Cash from operations", "operating_cash_flow", p, m),
      ].filter(Boolean) as Input[],
    });
  }

  return flags;
}

// ------------------------------------------------------------ trends

export type Series = {
  id: string;
  title: string;
  note: string;
  format: "money" | "percent";
  higherIsBetter: boolean;
  points: { year: number; value: number; page: number }[];
};

export function trends(t: Table): Series[] {
  const pointsOf = (metric: Metric) =>
    t.years.flatMap((y) => {
      const v = t.get(metric, y);
      return v ? [{ year: y, value: v.value, page: v.page }] : [];
    });
  const derived = (f: (y: number) => { value: number; page: number } | null) =>
    t.years.flatMap((y) => {
      const r = f(y);
      return r ? [{ year: y, ...r }] : [];
    });

  const all: Series[] = [
    { id: "revenue", title: "Revenue", note: "Total sales", format: "money", higherIsBetter: true, points: pointsOf("revenue") },
    { id: "operating_profit", title: "Operating profit", note: "Profit from the business before interest and tax", format: "money", higherIsBetter: true, points: pointsOf("operating_profit") },
    {
      id: "margin",
      title: "Operating margin",
      note: "Share of sales kept as operating profit",
      format: "percent",
      higherIsBetter: true,
      points: derived((y) => {
        const r = ratio(t.get("operating_profit", y), t.get("revenue", y));
        return r === null ? null : { value: r, page: t.get("operating_profit", y)!.page };
      }),
    },
    {
      id: "fcf",
      title: "Free cash flow",
      note: "Cash from operations minus investment spending",
      format: "money",
      higherIsBetter: true,
      points: derived((y) => {
        const o = t.get("operating_cash_flow", y);
        const c = t.get("capex", y);
        return o && c ? { value: o.value - c.value, page: o.page } : null;
      }),
    },
    {
      id: "net_debt",
      title: "Net debt",
      note: "Borrowings minus cash (below zero means net cash)",
      format: "money",
      higherIsBetter: false,
      points: derived((y) => {
        const d = t.get("borrowings", y);
        const c = t.get("cash", y);
        return d && c ? { value: d.value - c.value, page: d.page } : null;
      }),
    },
  ];
  return all.filter((s) => s.points.length >= 2);
}

// ------------------------------------------------------------ valuation

export type Quote = {
  symbol: string;
  name: string;
  price: number; // in major units (pounds, not pence)
  currency: string; // ISO, e.g. "GBP"
  asOf: string; // date of the price
  source: "live" | "manual";
};

// Alpha Vantage gives London prices in pence ("GBX"); convert to pounds.
export function toMajor(price: number, currency: string): { price: number; currency: string } {
  const c = currency.toUpperCase();
  if (c === "GBX" || c === "GBP0.01" || c === "GBPENCE") return { price: price / 100, currency: "GBP" };
  if (c === "ZAC") return { price: price / 100, currency: "ZAR" };
  if (c === "ILA") return { price: price / 100, currency: "ILS" };
  return { price, currency: c };
}

export type Valuation = {
  currencyMismatch: boolean;
  rows: { id: string; label: string; value: string; explanation: string; inputs: Input[] }[];
};

export function valuation(t: Table, q: Quote): Valuation {
  const y = t.current;
  const cur = t.currency;
  const rows: Valuation["rows"] = [];
  if (q.currency !== cur) return { currencyMismatch: true, rows };

  const ps = (v: number) => perShare(v, cur);
  const priceStr = ps(q.price);
  const shares = t.get("shares_in_issue", y);
  const eps = t.get("basic_eps", y);
  const dps = t.get("dividend_per_share", y);
  const equity = t.get("total_equity", y);
  const debt = t.get("borrowings", y);
  const cash = t.get("cash", y);
  const count = (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(2)}bn` : `${(v / 1e6).toFixed(1)}m`);
  const m = (v: number) => money(v, cur);
  const priceInput: Input = { label: `Share price (${q.asOf})`, value: priceStr, page: 0, year: 0 };

  if (shares) {
    const cap = q.price * shares.value;
    rows.push({
      id: "market_value",
      label: "Market value",
      value: m(cap),
      explanation: `What the whole company is worth at today’s share price: ${priceStr} × ${count(shares.value)} shares.`,
      inputs: [priceInput, inp(t, "Shares in issue", "shares_in_issue", y, count)!],
    });
    if (debt && cash) {
      const ev = cap + debt.value - cash.value;
      rows.push({
        id: "enterprise_value",
        label: "Value including debt",
        value: m(ev),
        explanation: `Market value plus borrowings minus cash. Roughly what a buyer would pay to own the whole business, debts and all (leases not included).`,
        inputs: [inp(t, "Borrowings", "borrowings", y, m)!, inp(t, "Cash", "cash", y, m)!],
      });
    }
  }

  if (eps) {
    if (eps.value > 0) {
      const pe = q.price / eps.value;
      rows.push({
        id: "pe",
        label: "Price to earnings (P/E)",
        value: times(pe),
        explanation: `You pay ${priceStr} for ${ps(eps.value)} of last year’s profit per share. At that profit, it would take about ${pe.toFixed(0)} years of earnings to add up to the share price. A higher number means buyers expect profits to grow; a lower one means they expect less, or see more risk.`,
        inputs: [priceInput, inp(t, "Earnings per share", "basic_eps", y, ps)!],
      });
      rows.push({
        id: "earnings_yield",
        label: "Earnings yield",
        value: pctPlain(eps.value / q.price),
        explanation: `The P/E turned upside down: last year’s profit per share as a percentage of the share price. Useful to compare with interest rates on savings.`,
        inputs: [priceInput, inp(t, "Earnings per share", "basic_eps", y, ps)!],
      });
    } else {
      rows.push({
        id: "pe",
        label: "Price to earnings (P/E)",
        value: "n/a (loss)",
        explanation: `The company made a loss per share of ${ps(Math.abs(eps.value))}, so there are no earnings to compare the price with.`,
        inputs: [inp(t, "Earnings per share", "basic_eps", y, ps)!],
      });
    }
  }

  if (dps && dps.value > 0) {
    rows.push({
      id: "dividend_yield",
      label: "Dividend yield",
      value: pctPlain(dps.value / q.price),
      explanation: `Last year’s dividend (${ps(dps.value)} a share) as a percentage of the share price${
        cur === "GBP" ? `: about £${((dps.value / q.price) * 100).toFixed(2)} a year for every £100 invested at this price` : ""
      }. Dividends can be cut, so this isn’t guaranteed.`,
      inputs: [priceInput, inp(t, "Dividend per share", "dividend_per_share", y, ps)!],
    });
  }

  if (equity && shares && equity.value > 0) {
    const bvps = equity.value / shares.value;
    rows.push({
      id: "pb",
      label: "Price to book value",
      value: times(q.price / bvps),
      explanation: `Book value is what the accounts say shareholders own (assets minus debts): ${ps(bvps)} a share. The share price is ${(q.price / bvps).toFixed(1)} times that. Businesses built on brands or software usually trade well above book value; banks and property firms closer to it.`,
      inputs: [priceInput, inp(t, "Total equity", "total_equity", y, m)!, inp(t, "Shares in issue", "shares_in_issue", y, count)!],
    });
  }

  return { currencyMismatch: false, rows };
}
