// Shapes shared by the browser and the server.

export type PageText = { page: number; text: string };

// "number-found": the exact wording wasn't found, but the figure itself
// appears on the cited page (common with tables, whose text comes out of a
// PDF in a jumbled order).
export type CheckStatus = "matched" | "page-corrected" | "number-found" | "not-found";

export type Severity = "high" | "medium" | "low";

export type Cited = {
  page: number;
  quote: string;
  check?: CheckStatus;
};

export type Kpi = Cited & {
  label: string;
  value: string;
  prior_value: string | null;
  change_pct: number | null;
  higher_is_better: boolean;
};

export type Risk = Cited & {
  title: string;
  detail: string;
  severity: Severity;
};

export type Point = { text: string; page: number };
export type SwotPoint = Point;

export type WatchItem = { what: string; why: string; page: number };

export type Memo = {
  company: {
    name: string;
    sector: string;
    headquarters: string;
    period: string;
    currency: string;
    description: string;
    page: number;
    ticker: string; // "" when the report doesn't state it
    exchange: string; // "" when the report doesn't state it
  };
  summary: Point[];
  kpis: Kpi[];
  risks: Risk[];
  swot: {
    strengths: SwotPoint[];
    weaknesses: SwotPoint[];
    opportunities: SwotPoint[];
    threats: SwotPoint[];
  };
  red_flags: Risk[];
  case_for: Point[];
  case_against: Point[];
  must_believe: Point[];
  if_you_own: Point[];
  watch_next: WatchItem[];
};

// Raw figures the AI copies out of the accounts. All maths is done in code
// from these, never by the AI.
export const METRICS = [
  "revenue",
  "operating_profit",
  "adjusted_operating_profit",
  "profit_before_tax",
  "net_profit",
  "operating_cash_flow",
  "capex",
  "cash",
  "borrowings",
  "lease_liabilities",
  "total_equity",
  "current_assets",
  "current_liabilities",
  "trade_receivables",
  "finance_costs",
  "basic_eps",
  "dividend_per_share",
  "shares_in_issue",
] as const;

export type Metric = (typeof METRICS)[number];

export const UNITS = [
  "units",
  "thousands",
  "millions",
  "billions",
  "minor_per_share", // pence or cents per share
  "major_per_share", // pounds, dollars or euros per share
] as const;

export type Unit = (typeof UNITS)[number];

export type Figure = Cited & {
  metric: Metric;
  fiscal_year: number;
  value: number;
  unit: Unit;
};

export type Financials = {
  currency: string; // ISO code, e.g. "GBP"
  current_year: number;
  figures: Figure[];
};

export type ChangeKind = "new_risk" | "removed_risk" | "strategy" | "tone" | "numbers" | "other";
export type Outcome = "delivered" | "partly" | "missed" | "not_mentioned" | "too_early";

// One side of a comparison: where it was said, in which report. page 0 / ""
// means "nothing to cite on this side" (e.g. a risk that was dropped).
export type Side = { page: number; quote: string; check?: CheckStatus };

export type Change = {
  title: string;
  detail: string;
  kind: ChangeKind;
  current: Side;
  prior: Side;
};

export type Pledge = {
  promise: string;
  outcome: Outcome;
  evidence: string;
  prior: Side;
  current: Side;
};

export type Comparison = {
  prior_period: string;
  headline: string;
  changes: Change[];
  promises: Pledge[];
};

export type ComparisonResult = {
  comparison: Comparison;
  meta: {
    priorFileName: string;
    checked: number;
    matched: number;
    sample?: boolean;
  };
};

export type AnalysisResult = {
  memo: Memo;
  financials: Financials;
  meta: {
    fileName: string;
    totalPages: number;
    pagesRead: number[];
    model: string;
    checked: number;
    matched: number;
    figuresChecked: number;
    figuresUsable: number;
    sample?: boolean;
  };
};
