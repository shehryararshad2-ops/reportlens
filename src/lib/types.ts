// Shapes shared by the browser and the server.

export type PageText = { page: number; text: string };

export type CheckStatus = "matched" | "page-corrected" | "not-found";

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

export type SwotPoint = { text: string; page: number };

// Raw numbers the AI copies out of the accounts. The scorecard maths is done
// in code from these (see scorecard.ts), never by the AI.
export type FigureKey =
  | "revenue"
  | "revenue_prior"
  | "operating_profit"
  | "net_profit"
  | "operating_cash_flow"
  | "capex"
  | "net_debt"
  | "interest_expense"
  | "dividends_paid"
  | "shares"
  | "shares_prior";

export type Figure = Cited & { value: number };

export type Figures = Record<FigureKey, Figure | null>;

export type Point = { text: string; page: number };
export type WatchItem = { metric: string; why: string };

export type Memo = {
  company: {
    name: string;
    sector: string;
    headquarters: string;
    period: string;
    currency: string;
    description: string;
    page: number;
  };
  summary: { text: string; page: number }[];
  kpis: Kpi[];
  risks: Risk[];
  swot: {
    strengths: SwotPoint[];
    weaknesses: SwotPoint[];
    opportunities: SwotPoint[];
    threats: SwotPoint[];
  };
  red_flags: Risk[];
  figures: Figures;
  investor: {
    case_for: Point[];
    case_against: Point[];
    must_believe: string[];
    watch_next: WatchItem[];
  };
};

export type AnalysisResult = {
  memo: Memo;
  meta: {
    fileName: string;
    totalPages: number;
    pagesRead: number[];
    model: string;
    checked: number;
    matched: number;
    sample?: boolean;
  };
};
