import { connection } from "next/server";
import { parseQuote, parseSearch, problemIn, rankMatches, type Match } from "@/lib/price";

// Looks up a company's latest share price with Alpha Vantage. The free key
// allows 25 calls a day, so answers are remembered for a few hours.

const BASE = "https://www.alphavantage.co/query";
const TTL = 6 * 60 * 60 * 1000;
const cache = new Map<string, { at: number; json: Record<string, unknown> }>();

async function call(params: Record<string, string>) {
  const key = process.env.ALPHA_VANTAGE_API_KEY!;
  const id = JSON.stringify(params);
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < TTL) return hit.json;
  const res = await fetch(`${BASE}?${new URLSearchParams({ ...params, apikey: key })}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Price service answered ${res.status}`);
  const json = (await res.json()) as Record<string, unknown>;
  if (!problemIn(json)) cache.set(id, { at: Date.now(), json });
  return json;
}

// GET /api/price?q=Greggs&ticker=GRG&currency=GBP   finds the listing, then its price
// GET /api/price?symbol=GRG.LON&currency=GBX&name=…  prices a listing the user picked
export async function GET(req: Request) {
  await connection(); // never prerender: the key and the price are only known at request time
  if (!process.env.ALPHA_VANTAGE_API_KEY) {
    return Response.json({ configured: false, matches: [], quote: null });
  }
  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.slice(0, 80) ?? "";
  const ticker = url.searchParams.get("ticker")?.slice(0, 20) ?? "";
  const currency = url.searchParams.get("currency")?.slice(0, 10) ?? "";
  const symbol = url.searchParams.get("symbol")?.slice(0, 30) ?? "";

  try {
    let matches: Match[] = [];
    let chosen: Match | undefined;

    if (symbol) {
      chosen = { symbol, name: url.searchParams.get("name") ?? symbol, region: "", currency, score: 1 };
    } else {
      // Try the ticker first (most precise), then the company name.
      for (const keywords of [ticker, q].filter(Boolean)) {
        const json = await call({ function: "SYMBOL_SEARCH", keywords });
        const problem = problemIn(json);
        if (problem) return Response.json({ configured: true, matches: [], quote: null, error: problem });
        matches = rankMatches(parseSearch(json), ticker, currency);
        if (matches.length) break;
      }
      chosen = matches[0];
      if (!chosen) {
        return Response.json({ configured: true, matches: [], quote: null, error: "Couldn’t find this company’s shares automatically. Type the price in yourself." });
      }
    }

    const json = await call({ function: "GLOBAL_QUOTE", symbol: chosen.symbol });
    const problem = problemIn(json);
    if (problem) return Response.json({ configured: true, matches, quote: null, error: problem });
    const quote = parseQuote(json, chosen);
    return Response.json({
      configured: true,
      matches: matches.slice(0, 6),
      quote,
      error: quote ? undefined : "No recent price was found for that listing. Pick another or type the price in yourself.",
    });
  } catch (err) {
    console.error(err);
    return Response.json({ configured: true, matches: [], quote: null, error: "The share price service didn’t respond. Type the price in yourself." });
  }
}
