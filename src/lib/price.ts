// Turns Alpha Vantage's answers into a share price. Kept separate from the
// route so it can be tested without calling the internet.

import { toMajor, type Quote } from "./finance";

export type Match = { symbol: string; name: string; region: string; currency: string; score: number };

type Raw = Record<string, unknown>;

// Alpha Vantage answers 200 OK even when something went wrong, with the
// problem described in one of these fields.
export function problemIn(json: Raw): string | null {
  const msg = json["Error Message"] ?? json["Note"] ?? json["Information"];
  if (typeof msg !== "string") return null;
  if (/rate limit|requests per day|call frequency|premium/i.test(msg)) {
    return "The free share price lookup has hit its daily limit. Type the price in yourself for now.";
  }
  return "The share price service couldn't answer that. Type the price in yourself instead.";
}

export function parseSearch(json: Raw): Match[] {
  const list = Array.isArray(json.bestMatches) ? (json.bestMatches as Raw[]) : [];
  return list
    .filter((m) => m["1. symbol"] && /equity/i.test(String(m["3. type"] ?? "")))
    .map((m) => ({
      symbol: String(m["1. symbol"]),
      name: String(m["2. name"] ?? ""),
      region: String(m["4. region"] ?? ""),
      currency: String(m["8. currency"] ?? ""),
      score: Number(m["9. matchScore"] ?? 0),
    }));
}

// Pick the listing most likely to be the company in the report: the ticker
// the report gives, in the report's currency (London quotes in pence count as
// pounds), then the best name match.
export function rankMatches(matches: Match[], ticker: string, currency: string): Match[] {
  const want = currency.toUpperCase();
  const tick = ticker.trim().toUpperCase();
  const score = (m: Match) => {
    let s = m.score;
    const base = m.symbol.split(".")[0].toUpperCase();
    if (tick && base === tick) s += 2;
    if (toMajor(1, m.currency).currency === want) s += 1;
    return s;
  };
  return [...matches].sort((a, b) => score(b) - score(a));
}

export function parseQuote(json: Raw, match: Match): Quote | null {
  const q = json["Global Quote"] as Raw | undefined;
  if (!q || typeof q !== "object") return null;
  const raw = Number(q["05. price"]);
  if (!Number.isFinite(raw) || raw <= 0) return null;
  const { price, currency } = toMajor(raw, match.currency);
  return {
    symbol: match.symbol,
    name: match.name,
    price,
    currency,
    asOf: String(q["07. latest trading day"] ?? ""),
    source: "live",
  };
}
