import type { Figure, Financials } from "../src/lib/types";

// Built like a UK retailer's accounts: £m tables, pence per share.
const f = (metric: Figure["metric"], fiscal_year: number, value: number, unit: Figure["unit"] = "millions", check: Figure["check"] = "matched"): Figure => ({
  metric, fiscal_year, value, unit, page: 100, quote: "", check,
});

export const RETAILER: Financials = {
  currency: "GBP",
  current_year: 2025,
  figures: [
    f("revenue", 2025, 2000), f("revenue", 2024, 1800), f("revenue", 2023, 1600), f("revenue", 2021, 1200),
    f("operating_profit", 2025, 180), f("operating_profit", 2024, 170),
    f("adjusted_operating_profit", 2025, 200),
    f("net_profit", 2025, 130), f("net_profit", 2024, 125),
    f("operating_cash_flow", 2025, 300), f("operating_cash_flow", 2024, 280),
    f("capex", 2025, 250), f("capex", 2024, 200),
    f("cash", 2025, 100), f("borrowings", 2025, 0),
    f("lease_liabilities", 2025, 300),
    f("total_equity", 2025, 500),
    f("current_assets", 2025, 300), f("current_liabilities", 2025, 400),
    f("trade_receivables", 2025, 120), f("trade_receivables", 2024, 90),
    f("finance_costs", 2025, 20),
    f("basic_eps", 2025, 128.0, "minor_per_share"),
    f("dividend_per_share", 2025, 65.0, "minor_per_share"), f("dividend_per_share", 2024, 62, "minor_per_share"),
    f("shares_in_issue", 2025, 101.5), f("shares_in_issue", 2024, 101.0),
    // An unmatched figure must be ignored, never used.
    f("cash", 2024, 999999, "millions", "not-found"),
  ],
};
