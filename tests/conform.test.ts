import { test } from "node:test";
import assert from "node:assert/strict";
import { conform } from "../src/lib/conform";
import { comparisonSchema, financialsSchema, memoSchema } from "../src/lib/schema";
import type { Comparison, Financials, Memo } from "../src/lib/types";

test("an empty answer becomes a complete, safe memo", () => {
  const m = conform(memoSchema, {}) as Memo;
  assert.equal(m.company.name, "");
  assert.deepEqual(m.summary, []);
  assert.deepEqual(m.swot.threats, []);
  assert.deepEqual(m.watch_next, []);
});

test("wrong types are repaired and extra fields dropped", () => {
  const m = conform(memoSchema, {
    company: { name: "Greggs plc", page: "3", extra: 1 },
    kpis: [{ label: "Revenue", value: "£2,014m", prior_value: null, change_pct: "11.3", higher_is_better: "true", page: 4, quote: "q" }],
    risks: [{ title: "t", detail: "d", severity: "critical", page: 9, quote: "q" }],
  }) as Memo;
  assert.equal(m.company.page, 3);
  assert.equal("extra" in m.company, false);
  assert.equal(m.kpis[0].prior_value, null);
  assert.equal(m.kpis[0].change_pct, 11.3);
  assert.equal(m.kpis[0].higher_is_better, true);
  assert.equal(m.risks[0].severity, "high"); // unknown enum -> first option
});

test("figures keep real numbers; missing numbers become NaN so they can be dropped", () => {
  const f = conform(financialsSchema, {
    currency: "GBP",
    current_year: 2025,
    figures: [
      { metric: "revenue", fiscal_year: 2025, value: "2,014.4", unit: "millions", page: 5, quote: "q" },
      { metric: "cash", fiscal_year: 2025, unit: "millions", page: 5, quote: "q" },
    ],
  }) as Financials;
  assert.equal(f.figures[0].value, 2014.4);
  assert.ok(Number.isNaN(f.figures[1].value));
});

test("comparison sides default to page 0", () => {
  const c = conform(comparisonSchema, { changes: [{ title: "x", kind: "tone", current: { page: 4, quote: "q" } }] }) as Comparison;
  assert.deepEqual(c.changes[0].prior, { page: 0, quote: "" });
  assert.equal(c.changes[0].kind, "tone");
});

import { jsonIn } from "../src/lib/claude";

test("a JSON answer written as text is recovered", () => {
  assert.deepEqual(jsonIn('Here you go:\n```json\n{"a": {"b": 1}}\n```'), { a: { b: 1 } });
  assert.equal(jsonIn("no json here"), undefined);
  assert.equal(jsonIn("{broken"), undefined);
});
