import { test } from "node:test";
import assert from "node:assert/strict";
import { buildTable, computedFlags, scorecard, trends, valuation, toMajor, normaliseFigure } from "../src/lib/finance";
import { RETAILER } from "./fixtures";

const t = buildTable(RETAILER);
const card = Object.fromEntries(scorecard(t).map((c) => [c.id, c]));

test("units are converted to whole currency and pounds per share", () => {
  assert.equal(t.get("revenue", 2025)?.value, 2_000_000_000);
  assert.equal(t.get("basic_eps", 2025)?.value, 1.28);
  assert.equal(t.get("shares_in_issue", 2025)?.value, 101_500_000);
  assert.equal(normaliseFigure({ ...RETAILER.figures[0], metric: "basic_eps", unit: "millions" }), null);
  assert.equal(normaliseFigure({ ...RETAILER.figures[0], metric: "revenue", unit: "minor_per_share" }), null);
});

test("unmatched figures are never used", () => {
  assert.equal(t.get("cash", 2024), undefined);
  assert.equal(t.left_out, 1);
});

test("years and current year", () => {
  assert.deepEqual(t.years, [2021, 2023, 2024, 2025]);
  assert.equal(t.current, 2025);
  assert.equal(t.prior, 2024);
});

test("profit", () => {
  assert.equal(card.profit.status, "good");
  assert.equal(card.profit.value, "£130.0m");
});

test("margin 9.0% vs 9.4%: fell less than a tenth, so good", () => {
  assert.equal(card.margin.value, "9.0%");
  assert.equal(card.margin.prior, "9.4%");
  assert.equal(card.margin.status, "good");
});

test("growth 11.1% with 4-year average from 2021", () => {
  assert.equal(card.growth.value, "+11.1%");
  assert.equal(card.growth.status, "good");
  // (2000/1200)^(1/4)-1 = 13.6%
  assert.match(card.growth.explanation, /Over 4 years .* 13\.6% a year/);
});

test("cash conversion 300/180 = 167%", () => {
  assert.equal(card.cash.value, "167%");
  assert.equal(card.cash.status, "good");
});

test("free cash flow 300-250 = 50m", () => {
  assert.equal(card.fcf.value, "£50.0m");
  assert.equal(card.fcf.prior, "£80.0m");
  assert.equal(card.fcf.status, "good");
});

test("net cash when borrowings are zero, leases mentioned", () => {
  assert.equal(card.debt.measure, "Net cash");
  assert.equal(card.debt.value, "£100.0m");
  assert.match(card.debt.explanation, /£300\.0m of lease/);
});

test("interest cover 180/20 = 9x", () => {
  assert.equal(card.interest.value, "9.0×");
  assert.equal(card.interest.status, "good");
});

test("current ratio 0.75 is a concern", () => {
  assert.equal(card.liquidity.value, "0.8×");
  assert.equal(card.liquidity.status, "concern");
});

test("dividend cover 128/65 = 1.97x, raised from 62p", () => {
  assert.equal(card.dividend.value, "2.0×");
  assert.equal(card.dividend.status, "good");
  assert.match(card.dividend.explanation, /65\.0p a share and earned 128\.0p/);
  assert.match(card.dividend.explanation, /went up/);
});

test("dilution +0.5% is stable", () => {
  assert.equal(card.dilution.value, "+0.5%");
  assert.equal(card.dilution.status, "good");
});

test("computed flags: receivables +33% vs revenue +11%; adjusted gap 10% is not flagged", () => {
  const flags = computedFlags(t);
  assert.equal(flags.length, 1);
  assert.match(flags[0].title, /customers/);
});

test("trends need two years", () => {
  const ids = trends(t).map((s) => s.id);
  assert.deepEqual(ids, ["revenue", "operating_profit", "margin", "fcf"]);
  assert.equal(trends(t)[0].points.length, 4);
});

test("pence prices become pounds", () => {
  assert.deepEqual(toMajor(2105, "GBX"), { price: 21.05, currency: "GBP" });
  assert.deepEqual(toMajor(12.5, "usd"), { price: 12.5, currency: "USD" });
});

test("valuation at £21.05", () => {
  const v = valuation(t, { symbol: "X.LON", name: "X", price: 21.05, currency: "GBP", asOf: "2026-12-04", source: "live" });
  const row = Object.fromEntries(v.rows.map((r) => [r.id, r.value]));
  assert.equal(v.currencyMismatch, false);
  assert.equal(row.market_value, "£2.14bn"); // 21.05 * 101.5m = 2,136.6m
  assert.equal(row.enterprise_value, "£2.04bn"); // + 0 - 100m
  assert.equal(row.pe, "16.4×"); // 21.05 / 1.28
  assert.equal(row.earnings_yield, "6.1%");
  assert.equal(row.dividend_yield, "3.1%"); // 0.65 / 21.05
  assert.equal(row.pb, "4.3×"); // book 500m/101.5m = 4.926
});

test("valuation refuses to mix currencies", () => {
  const v = valuation(t, { symbol: "X", name: "X", price: 10, currency: "USD", asOf: "", source: "manual" });
  assert.equal(v.currencyMismatch, true);
  assert.equal(v.rows.length, 0);
});

test("loss-making company", () => {
  const loss = buildTable({
    currency: "USD",
    current_year: 2025,
    figures: [
      { metric: "net_profit", fiscal_year: 2025, value: -50, unit: "millions", page: 1, quote: "", check: "matched" },
      { metric: "basic_eps", fiscal_year: 2025, value: -12.4, unit: "minor_per_share", page: 1, quote: "", check: "matched" },
    ],
  });
  const c = scorecard(loss);
  assert.equal(c.find((x) => x.id === "profit")!.status, "concern");
  assert.equal(c.find((x) => x.id === "margin")!.status, "unknown");
  const v = valuation(loss, { symbol: "X", name: "X", price: 3, currency: "USD", asOf: "", source: "manual" });
  assert.equal(v.rows.find((r) => r.id === "pe")!.value, "n/a (loss)");
});

test("margin falling by more than a tenth is flagged, even under 1 point", () => {
  const m = buildTable({
    currency: "GBP",
    current_year: 2025,
    figures: [
      { metric: "revenue", fiscal_year: 2025, value: 1204.3, unit: "millions", page: 1, quote: "", check: "matched" },
      { metric: "revenue", fiscal_year: 2024, value: 1136.1, unit: "millions", page: 1, quote: "", check: "matched" },
      { metric: "operating_profit", fiscal_year: 2025, value: 46.2, unit: "millions", page: 1, quote: "", check: "matched" },
      { metric: "operating_profit", fiscal_year: 2024, value: 53.9, unit: "millions", page: 1, quote: "", check: "matched" },
    ],
  });
  const c = scorecard(m).find((x) => x.id === "margin")!;
  assert.equal(c.value, "3.8%");
  assert.equal(c.status, "watch");
});
