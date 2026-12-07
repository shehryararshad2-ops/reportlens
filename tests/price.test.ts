import { test } from "node:test";
import assert from "node:assert/strict";
import { parseQuote, parseSearch, problemIn, rankMatches } from "../src/lib/price";

// Shapes as Alpha Vantage returns them.
const search = {
  bestMatches: [
    { "1. symbol": "GRGTF", "2. name": "Greggs plc", "3. type": "Equity", "4. region": "United States", "8. currency": "USD", "9. matchScore": "0.9000" },
    { "1. symbol": "GRG.LON", "2. name": "Greggs plc", "3. type": "Equity", "4. region": "United Kingdom", "8. currency": "GBX", "9. matchScore": "0.6000" },
    { "1. symbol": "GRGX", "2. name": "Greggs ETF", "3. type": "ETF", "4. region": "United States", "8. currency": "USD", "9. matchScore": "0.9500" },
  ],
};

test("search parses equities only and prefers the ticker in the report's currency", () => {
  const m = parseSearch(search);
  assert.equal(m.length, 2);
  assert.equal(rankMatches(m, "GRG", "GBP")[0].symbol, "GRG.LON");
  assert.equal(rankMatches(m, "", "GBP")[0].symbol, "GRG.LON");
  assert.equal(rankMatches(m, "", "USD")[0].symbol, "GRGTF");
});

test("quote in pence becomes pounds", () => {
  const m = parseSearch(search).find((x) => x.symbol === "GRG.LON")!;
  const q = parseQuote({ "Global Quote": { "01. symbol": "GRG.LON", "05. price": "2105.0000", "07. latest trading day": "2026-12-04" } }, m);
  assert.deepEqual(q, { symbol: "GRG.LON", name: "Greggs plc", price: 21.05, currency: "GBP", asOf: "2026-12-04", source: "live" });
  assert.equal(parseQuote({ "Global Quote": {} }, m), null);
});

test("rate limits and errors are recognised", () => {
  assert.match(problemIn({ Information: "We have detected your API key ... 25 requests per day." })!, /daily limit/);
  assert.match(problemIn({ "Error Message": "Invalid API call." })!, /couldn't answer/);
  assert.equal(problemIn(search), null);
});
