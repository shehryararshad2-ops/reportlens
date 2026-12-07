// The health scorecard. The AI only copies raw numbers out of the accounts
// (memo.figures); every ratio and every traffic light below is calculated
// here, in plain code, so the maths can't be "guessed".
//
// Thresholds are deliberately simple rules of thumb for a general investor.
// They don't suit every sector (banks and insurers especially), and the UI
// says so.

import type { Figure, Figures, FigureKey } from "./types";

export type Light = "green" | "amber" | "red" | "none";

export type Measure = { label: string; value: string };

export type Score = {
  id: "profit" | "debt" | "cash" | "dividend" | "dilution";
  title: string;
  light: Light;
  headline: string; // the main number, e.g. "6.0%"
  verdict: string; // one plain-English line
  why: string; // why an investor should care
  measures: Measure[]; // the working, shown on demand
  sources: FigureKey[]; // which figures it was calculated from
};

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const times = (x: number) => `${x.toFixed(1)}×`;
const v = (f: Figure | null) => (f ? f.value : null);

// "GBP millions" -> £ and m, so 212.6 shows as "£212.6m".
const SYMBOLS: [RegExp, string][] = [
  [/gbp|£|sterling|pound/i, "£"],
  [/usd|us\$|\$|dollar/i, "$"],
  [/eur|€|euro/i, "€"],
  [/pkr|rupee|\brs\b/i, "Rs "],
];
const SCALES: [RegExp, string][] = [
  [/billion|\bbn\b/i, "bn"],
  [/million|\bm\b|\bmn\b/i, "m"],
  [/thousand|'?000|\bk\b/i, "k"],
];

export function money(x: number, unit: string) {
  const n = Math.abs(x).toLocaleString("en-GB", { maximumFractionDigits: 1 });
  const sign = x < 0 ? "−" : "";
  const symbol = SYMBOLS.find(([re]) => re.test(unit))?.[1];
  const scale = SCALES.find(([re]) => re.test(unit))?.[1] ?? "";
  if (symbol) return `${sign}${symbol}${n}${scale}`;
  return `${sign}${n}${unit ? ` (${unit})` : ""}`;
}

export function buildScorecard(f: Figures, unit: string): Score[] {
  return [profit(f, unit), debt(f, unit), cash(f, unit), dividend(f, unit), dilution(f)];
}

function profit(f: Figures, unit: string): Score {
  const base = {
    id: "profit" as const,
    title: "Profitability",
    why: "Profit margin shows how much of each £1 of sales the company keeps after running the business. Higher margins usually mean more pricing power and more room for error.",
    sources: ["revenue", "revenue_prior", "operating_profit"] as FigureKey[],
  };
  const rev = v(f.revenue);
  const op = v(f.operating_profit);
  if (rev === null || op === null || rev <= 0) {
    return { ...base, light: "none", headline: "n/a", verdict: "Not enough figures in the pages read to work out a margin.", measures: [] };
  }
  const margin = op / rev;
  const prior = v(f.revenue_prior);
  const growth = prior && prior > 0 ? rev / prior - 1 : null;
  const measures: Measure[] = [
    { label: "Revenue", value: money(rev, unit) },
    { label: "Operating profit", value: money(op, unit) },
    { label: "Operating margin", value: pct(margin) },
  ];
  if (growth !== null) measures.push({ label: "Revenue growth", value: pct(growth) });

  const growthNote = growth === null ? "" : growth >= 0 ? ` Sales grew ${pct(growth)}.` : ` Sales fell ${pct(-growth)}.`;
  if (op <= 0) {
    return { ...base, light: "red", headline: pct(margin), verdict: `The company made an operating loss this year.${growthNote}`, measures };
  }
  if (margin >= 0.1) {
    return { ...base, light: "green", headline: pct(margin), verdict: `Healthy: it keeps ${pct(margin)} of sales as operating profit.${growthNote}`, measures };
  }
  if (margin >= 0.03) {
    return { ...base, light: "amber", headline: pct(margin), verdict: `Thin-ish: ${pct(margin)} of sales becomes operating profit. Normal for some sectors like supermarkets, tight for most.${growthNote}`, measures };
  }
  return { ...base, light: "red", headline: pct(margin), verdict: `Very thin: only ${pct(margin)} of sales becomes operating profit, so small setbacks could wipe it out.${growthNote}`, measures };
}

function debt(f: Figures, unit: string): Score {
  const base = {
    id: "debt" as const,
    title: "Debt",
    why: "Debt magnifies everything. A company that owes a lot compared with what it earns has less room when trading gets tough, and lenders get paid before shareholders.",
    sources: ["net_debt", "operating_profit", "interest_expense"] as FigureKey[],
  };
  const nd = v(f.net_debt);
  const op = v(f.operating_profit);
  const interest = v(f.interest_expense);
  if (nd === null) {
    return { ...base, light: "none", headline: "n/a", verdict: "The report pages read don't give a net debt figure.", measures: [] };
  }
  const measures: Measure[] = [{ label: nd <= 0 ? "Net cash" : "Net debt", value: money(Math.abs(nd), unit) }];
  const cover = op !== null && interest && interest > 0 ? op / interest : null;
  if (cover !== null) measures.push({ label: "Interest cover (operating profit ÷ interest)", value: times(cover) });

  if (nd <= 0) {
    return { ...base, light: "green", headline: "Net cash", verdict: "It holds more cash than it owes, so debt isn't a worry.", measures };
  }
  if (op === null || op <= 0) {
    return { ...base, light: "red", headline: money(nd, unit), verdict: "It has net debt but no operating profit to pay it down from.", measures };
  }
  const lev = nd / op;
  measures.unshift({ label: "Net debt ÷ operating profit", value: times(lev) });
  const coverNote = cover !== null && cover < 3 ? ` Interest takes a big bite: profit covers it only ${times(cover)}.` : "";
  if (lev <= 2 && (cover === null || cover >= 3)) {
    return { ...base, light: "green", headline: times(lev), verdict: `Comfortable: net debt is about ${times(lev)} a year's operating profit.`, measures };
  }
  if (lev <= 4) {
    return { ...base, light: "amber", headline: times(lev), verdict: `Worth watching: net debt is about ${times(lev)} a year's operating profit.${coverNote}`, measures };
  }
  return { ...base, light: "red", headline: times(lev), verdict: `Heavy: net debt is about ${times(lev)} a year's operating profit.${coverNote}`, measures };
}

function cash(f: Figures, unit: string): Score {
  const base = {
    id: "cash" as const,
    title: "Cash generation",
    why: "Profit is an accounting opinion, cash is a fact. Free cash flow is the money left after investing in the business, and it's what pays dividends and debts.",
    sources: ["operating_cash_flow", "capex", "operating_profit"] as FigureKey[],
  };
  const ocf = v(f.operating_cash_flow);
  const capex = v(f.capex);
  const op = v(f.operating_profit);
  if (ocf === null || capex === null) {
    return { ...base, light: "none", headline: "n/a", verdict: "Not enough cash flow figures in the pages read.", measures: [] };
  }
  const fcf = ocf - Math.abs(capex);
  const measures: Measure[] = [
    { label: "Cash from operations", value: money(ocf, unit) },
    { label: "Spent on investment (capex)", value: money(Math.abs(capex), unit) },
    { label: "Free cash flow", value: money(fcf, unit) },
  ];
  const conversion = op && op > 0 ? ocf / op : null;
  if (conversion !== null) measures.push({ label: "Cash from operations ÷ operating profit", value: pct(conversion) });

  if (fcf <= 0) {
    return { ...base, light: "red", headline: money(fcf, unit), verdict: "It spent more than it brought in, so free cash flow was negative this year.", measures };
  }
  if (conversion !== null && conversion < 0.8) {
    return { ...base, light: "amber", headline: money(fcf, unit), verdict: `Positive free cash flow, but only ${pct(conversion)} of operating profit turned into cash. Worth asking why.`, measures };
  }
  return { ...base, light: "green", headline: money(fcf, unit), verdict: "Solid: profit is turning into real cash, with money left over after investment.", measures };
}

function dividend(f: Figures, unit: string): Score {
  const base = {
    id: "dividend" as const,
    title: "Dividend safety",
    why: "A dividend paid out of free cash flow can keep going. One paid from borrowing or savings is at risk of being cut.",
    sources: ["dividends_paid", "operating_cash_flow", "capex"] as FigureKey[],
  };
  const div = v(f.dividends_paid);
  const ocf = v(f.operating_cash_flow);
  const capex = v(f.capex);
  if (div === null) {
    return { ...base, light: "none", headline: "n/a", verdict: "The pages read don't show dividends paid.", measures: [] };
  }
  if (div === 0) {
    return { ...base, light: "none", headline: "None", verdict: "No dividend was paid this year, so there's nothing to cover.", measures: [] };
  }
  const measures: Measure[] = [{ label: "Dividends paid", value: money(Math.abs(div), unit) }];
  if (ocf === null || capex === null) {
    return { ...base, light: "none", headline: "n/a", verdict: "A dividend was paid, but there aren't enough cash flow figures to check it's covered.", measures };
  }
  const fcf = ocf - Math.abs(capex);
  const cover = fcf / Math.abs(div);
  measures.push({ label: "Free cash flow", value: money(fcf, unit) }, { label: "Cover (free cash flow ÷ dividends)", value: times(cover) });
  if (cover >= 1.5) {
    return { ...base, light: "green", headline: times(cover), verdict: `Well covered: free cash flow was ${times(cover)} the dividend.`, measures };
  }
  if (cover >= 1) {
    return { ...base, light: "amber", headline: times(cover), verdict: `Covered, just: free cash flow was ${times(cover)} the dividend, so there's little spare.`, measures };
  }
  return { ...base, light: "red", headline: times(cover), verdict: "Not covered: the dividend was bigger than free cash flow this year, so it was partly paid from elsewhere.", measures };
}

function dilution(f: Figures): Score {
  const base = {
    id: "dilution" as const,
    title: "Dilution",
    why: "When a company issues new shares, each existing share owns a smaller slice of the business. Buybacks do the opposite.",
    sources: ["shares", "shares_prior"] as FigureKey[],
  };
  const now = v(f.shares);
  const before = v(f.shares_prior);
  if (now === null || before === null || before <= 0) {
    return { ...base, light: "none", headline: "n/a", verdict: "The pages read don't give share counts for both years.", measures: [] };
  }
  const change = now / before - 1;
  const signed = `${change > 0 ? "+" : ""}${pct(change)}`;
  const measures: Measure[] = [
    { label: "Average shares this year", value: now.toLocaleString("en-GB") },
    { label: "Average shares last year", value: before.toLocaleString("en-GB") },
    { label: "Change", value: signed },
  ];
  if (change <= -0.005) {
    return { ...base, light: "green", headline: signed, verdict: `Share count fell ${pct(-change)}, so each share owns a bigger slice (likely buybacks).`, measures };
  }
  if (change <= 0.01) {
    return { ...base, light: "green", headline: signed, verdict: "Share count barely moved, so your slice wasn't diluted.", measures };
  }
  if (change <= 0.05) {
    return { ...base, light: "amber", headline: signed, verdict: `Share count rose ${pct(change)}, a mild dilution of existing owners.`, measures };
  }
  return { ...base, light: "red", headline: signed, verdict: `Share count rose ${pct(change)}, so existing owners were noticeably diluted.`, measures };
}
