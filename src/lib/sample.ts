// A clearly fictional example so visitors can see the output without
// uploading anything (and without spending API credit).
// Replace this with a memo from a real report once you've run one.

import type { AnalysisResult } from "./types";

export const SAMPLE: AnalysisResult = {
  meta: {
    fileName: "northmere-foods-annual-report-2025.pdf",
    totalPages: 184,
    pagesRead: [1, 2, 3, 4, 6, 7, 12, 14, 15, 18, 22, 38, 39, 40, 41, 42, 96, 97, 102, 118, 119, 120, 122, 124, 141, 166],
    model: "sample",
    checked: 13,
    matched: 12,
    sample: true,
  },
  memo: {
    company: {
      name: "Northmere Foods plc",
      sector: "Food manufacturing (chilled and frozen ready meals)",
      headquarters: "Leeds, United Kingdom",
      period: "Year ended 31 December 2025",
      currency: "GBP millions",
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
    questions: [
      "How much of the 2026 contract renewal is already agreed, and on what pricing?",
      "Which of the £40.3m adjusting items do you expect to recur next year?",
      "What would net debt look like if the automation programme slips by a year?",
    ],
  },
};
