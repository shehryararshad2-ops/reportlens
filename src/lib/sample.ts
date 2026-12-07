// A clearly fictional example so visitors can see the output without
// uploading anything (and without spending API credit).
// Replace this with a memo from a real report once you've run one.

import type { AnalysisResult, ComparisonResult, Figure } from "./types";
import type { Quote } from "./finance";

export const SAMPLE: AnalysisResult = {
  financials: { currency: "GBP", current_year: 2025, figures: [] }, // filled in below
  meta: {
    fileName: "northmere-foods-annual-report-2025.pdf",
    totalPages: 184,
    pagesRead: [1, 2, 3, 4, 6, 7, 12, 14, 15, 18, 22, 38, 39, 40, 41, 42, 96, 97, 102, 118, 119, 120, 122, 124, 141, 166],
    model: "sample",
    checked: 13,
    matched: 12,
    figuresChecked: 0, // set below
    figuresUsable: 0,
    sample: true,
  },
  memo: {
    company: {
      name: "Northmere Foods plc",
      sector: "Food manufacturing (chilled and frozen ready meals)",
      headquarters: "Leeds, United Kingdom",
      period: "Year ended 31 December 2025",
      currency: "GBP millions",
      ticker: "NMF",
      exchange: "London Stock Exchange",
      description:
        "Northmere makes chilled and frozen ready meals sold mainly under supermarket own labels, plus two smaller branded ranges. It earns most of its money from long-term supply contracts with four UK grocers.",
      page: 2,
    },
    summary: [
      { text: "Sales grew 6% to £1,204m, but almost all of that came from price rises rather than selling more meals.", page: 3 },
      { text: "Profit margins recovered from last year's low as ingredient and energy costs eased, yet remain below pre-2022 levels.", page: 14 },
      { text: "The biggest exposure is customer concentration: two supermarkets account for 58% of revenue, and one contract is up for renewal in 2026.", page: 39 },
    ],
    kpis: [
      { label: "Revenue", value: "£1,204.3m", prior_value: "£1,136.1m", change_pct: 6.0, higher_is_better: true, page: 3, quote: "Group revenue increased by 6.0% to £1,204.3m (2024: £1,136.1m)", check: "matched" },
      { label: "Adjusted operating profit", value: "£71.8m", prior_value: "£58.2m", change_pct: 23.4, higher_is_better: true, page: 3, quote: "Adjusted operating profit of £71.8m (2024: £58.2m)", check: "matched" },
      { label: "Adjusted operating margin", value: "6.0%", prior_value: "5.1%", change_pct: null, higher_is_better: true, page: 14, quote: "adjusted operating margin improved to 6.0% from 5.1%", check: "matched" },
      { label: "Statutory profit before tax", value: "£31.5m", prior_value: "£40.9m", change_pct: -23.0, higher_is_better: true, page: 15, quote: "Statutory profit before tax was £31.5m (2024: £40.9m)", check: "matched" },
      { label: "Net debt", value: "£212.6m", prior_value: "£188.0m", change_pct: 13.1, higher_is_better: false, page: 18, quote: "Net debt at the year end was £212.6m (2024: £188.0m)", check: "matched" },
      { label: "Free cash flow", value: "£22.4m", prior_value: "£35.7m", change_pct: -37.3, higher_is_better: true, page: 18, quote: "free cash flow of £22.4m, down from £35.7m", check: "not-found" },
    ],
    risks: [
      { title: "Reliance on two supermarkets", detail: "Losing or repricing either contract would hit sales and profit hard, and one renews in 2026.", severity: "high", page: 39, quote: "our two largest customers together represented 58% of Group revenue", check: "matched" },
      { title: "Ingredient and energy costs", detail: "Margins are thin, so a renewed spike in costs could wipe out this year's recovery before prices can be passed on.", severity: "high", page: 40, quote: "inflation in raw materials, packaging and energy remains a principal risk", check: "matched" },
      { title: "Food safety", detail: "A contamination incident could trigger recalls and damage relationships with retail customers.", severity: "medium", page: 40, quote: "A major food safety incident could result in product recalls", check: "matched" },
      { title: "Labour availability", detail: "Factories depend on a large hourly workforce, and wage pressure and shortages continue.", severity: "medium", page: 41, quote: "availability and cost of labour across our manufacturing sites", check: "matched" },
      { title: "Rising debt", detail: "Net debt rose while cash generation fell, leaving less room if trading weakens.", severity: "medium", page: 42, quote: "leverage of 2.1 times remains within our covenant of 3.0 times", check: "matched" },
    ],
    swot: {
      strengths: [
        { text: "Long-standing supply relationships with the UK's largest grocers.", page: 6 },
        { text: "Scale across seven sites gives cost advantages over smaller rivals.", page: 7 },
      ],
      weaknesses: [
        { text: "Mostly own-label, so pricing power sits with the retailers.", page: 12 },
        { text: "Margins remain below pre-2022 levels.", page: 14 },
      ],
      opportunities: [
        { text: "Growth in premium and high-protein meal ranges.", page: 12 },
        { text: "Automation programme targets £9m of annual savings by 2027.", page: 22 },
      ],
      threats: [
        { text: "A key contract renewal in 2026 could come with lower prices.", page: 39 },
        { text: "Retailers expanding their own in-house production.", page: 38 },
      ],
    },
    red_flags: [
      { title: "Large gap between adjusted and statutory profit", detail: "£40.3m of items were excluded from adjusted profit, mostly restructuring and a site impairment. Worth checking how recurring these really are.", severity: "medium", page: 96, quote: "adjusting items totalling £40.3m, principally restructuring costs and the impairment", check: "matched" },
      { title: "Change of auditor", detail: "The company switched auditors this year. Usually routine, but worth asking why.", severity: "low", page: 102, quote: "following a competitive tender, the Board appointed a new external auditor", check: "matched" },
    ],
    case_for: [
      { text: "Margins are recovering as cost inflation eases, and adjusted operating profit rose 23%.", page: 3 },
      { text: "Supply contracts with the four biggest UK grocers give it steady, predictable volumes.", page: 6 },
      { text: "An automation programme aims to save £9m a year by 2027, which would lift margins further.", page: 22 },
    ],
    case_against: [
      { text: "Growth came from price rises, not selling more meals, so underlying demand is flat.", page: 3 },
      { text: "Two supermarkets make up 58% of sales and one contract is up for renewal in 2026.", page: 39 },
      { text: "Statutory profit fell and net debt rose, while cash generation weakened.", page: 18 },
    ],
    must_believe: [
      { text: "You'd need to believe that the 2026 contract renewal goes through without a big price cut.", page: 39 },
      { text: "You'd need to believe that the automation savings arrive on time and aren't handed back to retailers in lower prices.", page: 22 },
    ],
    if_you_own: [
      { text: "The dividend was held at 4.2p a share, with the Board saying it will be kept flat until net debt falls.", page: 18 },
      { text: "No share buyback was announced; the number of shares rose slightly because of employee share schemes.", page: 141 },
      { text: "Management expects 2026 adjusted operating profit to be in line with 2025.", page: 4 },
    ],
    watch_next: [
      { what: "The outcome of the 2026 supermarket contract renewal", why: "It covers a large share of sales, and its pricing will set margins for years.", page: 39 },
      { what: "Net debt at the half year", why: "It rose this year; the dividend policy depends on it coming down.", page: 18 },
      { what: "Sales volumes, not just revenue", why: "This year's growth was price-driven; volume growth would show real demand.", page: 14 },
    ],
  },
};

// Figures as the AI would copy them from the accounts (all £m unless stated).
const fig = (metric: Figure["metric"], fiscal_year: number, value: number, page: number, unit: Figure["unit"] = "millions"): Figure => ({
  metric, fiscal_year, value, unit, page, quote: "", check: "matched",
});

SAMPLE.financials = {
  currency: "GBP",
  current_year: 2025,
  figures: [
    fig("revenue", 2025, 1204.3, 118), fig("revenue", 2024, 1136.1, 118), fig("revenue", 2023, 1052.7, 166), fig("revenue", 2022, 968.4, 166), fig("revenue", 2021, 921.0, 166),
    fig("operating_profit", 2025, 46.2, 118), fig("operating_profit", 2024, 53.9, 118), fig("operating_profit", 2023, 31.0, 166), fig("operating_profit", 2022, 47.5, 166), fig("operating_profit", 2021, 62.3, 166),
    fig("adjusted_operating_profit", 2025, 71.8, 3), fig("adjusted_operating_profit", 2024, 58.2, 3),
    fig("profit_before_tax", 2025, 31.5, 118), fig("profit_before_tax", 2024, 40.9, 118),
    fig("net_profit", 2025, 24.1, 118), fig("net_profit", 2024, 31.0, 118),
    fig("operating_cash_flow", 2025, 61.0, 122), fig("operating_cash_flow", 2024, 72.3, 122), fig("operating_cash_flow", 2023, 55.0, 166), fig("operating_cash_flow", 2022, 68.2, 166), fig("operating_cash_flow", 2021, 80.4, 166),
    fig("capex", 2025, 38.6, 122), fig("capex", 2024, 36.6, 122), fig("capex", 2023, 30.1, 166), fig("capex", 2022, 28.0, 166), fig("capex", 2021, 25.2, 166),
    fig("cash", 2025, 41.8, 120), fig("cash", 2024, 52.0, 120), fig("cash", 2023, 60.0, 166), fig("cash", 2022, 70.1, 166), fig("cash", 2021, 85.0, 166),
    fig("borrowings", 2025, 254.4, 120), fig("borrowings", 2024, 240.0, 120), fig("borrowings", 2023, 236.0, 166), fig("borrowings", 2022, 230.0, 166), fig("borrowings", 2021, 210.0, 166),
    fig("lease_liabilities", 2025, 64.0, 120),
    fig("total_equity", 2025, 402.7, 120), fig("total_equity", 2024, 395.0, 120),
    fig("current_assets", 2025, 318.5, 120), fig("current_liabilities", 2025, 296.1, 120),
    fig("trade_receivables", 2025, 151.2, 120), fig("trade_receivables", 2024, 128.0, 120),
    fig("finance_costs", 2025, 14.7, 118), fig("finance_costs", 2024, 12.9, 118),
    fig("basic_eps", 2025, 10.4, 118, "minor_per_share"), fig("basic_eps", 2024, 13.4, 118, "minor_per_share"),
    fig("dividend_per_share", 2025, 4.2, 124, "minor_per_share"), fig("dividend_per_share", 2024, 4.2, 124, "minor_per_share"),
    fig("shares_in_issue", 2025, 231.6, 141), fig("shares_in_issue", 2024, 230.9, 141),
  ],
};
SAMPLE.meta.figuresChecked = SAMPLE.financials.figures.length;
SAMPLE.meta.figuresUsable = SAMPLE.financials.figures.length;

export const SAMPLE_QUOTE: Quote = {
  symbol: "NMF",
  name: "Northmere Foods plc",
  price: 1.28,
  currency: "GBP",
  asOf: "sample",
  source: "manual",
};

export const SAMPLE_COMPARISON: ComparisonResult = {
  meta: { priorFileName: "northmere-foods-annual-report-2024.pdf", checked: 12, matched: 12, sample: true },
  comparison: {
    prior_period: "Year ended 31 December 2024",
    headline: "Management sounds more cautious: last year's outlook promised margin growth, this year's only expects profit to hold steady.",
    changes: [
      { title: "Customer contract renewal added as a principal risk", detail: "Last year's report didn't list the 2026 renewal as a principal risk. This year it is ranked first.", kind: "new_risk", prior: { page: 0, quote: "" }, current: { page: 39, quote: "renewal of a major customer contract in 2026", check: "matched" } },
      { title: "Outlook softened", detail: "Last year management expected margins to keep improving. This year it expects adjusted profit to be flat.", kind: "tone", prior: { page: 5, quote: "we expect further margin progress in 2025", check: "matched" }, current: { page: 4, quote: "we expect adjusted operating profit to be broadly in line with 2025", check: "matched" } },
      { title: "New 'adjusted' measure for cash", detail: "The company now reports an 'adjusted free cash flow' that leaves out restructuring cash costs, which makes cash generation look stronger than the statutory figure.", kind: "numbers", prior: { page: 0, quote: "" }, current: { page: 19, quote: "adjusted free cash flow, which excludes restructuring cash costs", check: "matched" } },
      { title: "Brexit labelling risk dropped", detail: "The risk from post-Brexit labelling rules was removed as a principal risk, as the changes have now been made.", kind: "removed_risk", prior: { page: 41, quote: "changes to food labelling requirements following the UK's exit from the EU", check: "matched" }, current: { page: 0, quote: "" } },
    ],
    promises: [
      { promise: "Open the new Doncaster site in the first half of 2025", outcome: "delivered", evidence: "The Doncaster site opened in April 2025 and is now producing at full volume.", prior: { page: 22, quote: "our new Doncaster site will open in the first half of 2025", check: "matched" }, current: { page: 22, quote: "Doncaster opened in April 2025", check: "matched" } },
      { promise: "Bring net debt below £180m by the end of 2025", outcome: "missed", evidence: "Net debt rose to £212.6m, which the report puts down to higher investment and weaker cash flow.", prior: { page: 18, quote: "we aim to reduce net debt below £180m by the end of 2025", check: "matched" }, current: { page: 18, quote: "Net debt at the year end was £212.6m", check: "matched" } },
      { promise: "Deliver £4m of automation savings in 2025", outcome: "partly", evidence: "£2.6m of savings were delivered, with the rest pushed into 2026.", prior: { page: 22, quote: "delivering £4m of savings in 2025", check: "matched" }, current: { page: 22, quote: "£2.6m of savings were achieved in the year", check: "matched" } },
      { promise: "Launch a branded high-protein range", outcome: "not_mentioned", evidence: "This year's report doesn't say what happened to the planned range in the pages read.", prior: { page: 12, quote: "we will launch a branded high-protein range during 2025", check: "matched" }, current: { page: 0, quote: "" } },
    ],
  },
};
