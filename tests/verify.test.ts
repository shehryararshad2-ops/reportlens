import { test } from "node:test";
import assert from "node:assert/strict";
import { containsNumber, verifyFinancials, verifyComparison } from "../src/lib/verify";
import type { Comparison, Financials } from "../src/lib/types";

test("numbers are matched as whole tokens, commas ignored", () => {
  assert.ok(containsNumber("Revenue 1,204.3 1,136.1", 1204.3));
  assert.ok(containsNumber("Revenue 1,204,300", 1204300));
  assert.ok(containsNumber("Loss per share (12.4)p", -12.4));
  assert.ok(containsNumber("dividend 65.0p", 65));
  assert.ok(!containsNumber("112.35", 12.3));
  assert.ok(!containsNumber("1,204.35", 1204.3));
  assert.ok(!containsNumber("2025 revenue", 202));
});

const pages = [
  { page: 10, text: "Group revenue increased to £1,204.3m (2024: £1,136.1m)." },
  { page: 50, text: "Revenue\n1,204.3\n1,136.1\nCost of sales (800.0)" },
];

test("figures: quote match, jumbled table fallback, and rejection", () => {
  const fin: Financials = {
    currency: "GBP",
    current_year: 2025,
    figures: [
      { metric: "revenue", fiscal_year: 2025, value: 1204.3, unit: "millions", page: 10, quote: "Group revenue increased to £1,204.3m" },
      { metric: "revenue", fiscal_year: 2024, value: 1136.1, unit: "millions", page: 50, quote: "Revenue 1,136.1 restated" },
      { metric: "operating_profit", fiscal_year: 2025, value: 404.3, unit: "millions", page: 10, quote: "operating profit 404.3" },
      { metric: "revenue", fiscal_year: 2023, value: 1204.3, unit: "millions", page: 99, quote: "Group revenue increased to £1,204.3m" },
    ],
  };
  const r = verifyFinancials(fin, pages);
  assert.deepEqual(fin.figures.map((f) => f.check), ["matched", "number-found", "not-found", "page-corrected"]);
  assert.equal(fin.figures[3].page, 10);
  assert.deepEqual(r, { checked: 4, usable: 3 });
});

test("comparison sides are checked against their own report", () => {
  const c: Comparison = {
    prior_period: "2024",
    headline: "",
    changes: [
      { title: "", detail: "", kind: "removed_risk", prior: { page: 3, quote: "We will open 150 new shops" }, current: { page: 0, quote: "" } },
    ],
    promises: [
      { promise: "", outcome: "delivered", evidence: "", prior: { page: 3, quote: "We will open 150 new shops" }, current: { page: 10, quote: "We will open 150 new shops" } },
    ],
  };
  const r = verifyComparison(c, [{ page: 3, text: "In 2025 we will open 150 new shops." }], pages);
  assert.equal(c.changes[0].prior.check, "matched");
  assert.equal(c.changes[0].current.check, undefined);
  assert.equal(c.promises[0].current.check, "not-found");
  assert.deepEqual(r, { checked: 3, matched: 2 });
});
