"use client";

import { useEffect, useState } from "react";
import { perShare, valuation, type Quote, type Table } from "@/lib/finance";
import type { Match } from "@/lib/price";
import { Inputs } from "./Scorecard";
import { Glossed, Term } from "./Glossary";

type Props = {
  table: Table;
  company: string;
  ticker: string;
  pdfUrl?: string;
  sampleQuote?: Quote; // the fictional sample uses a made-up price, no lookup
};

type Lookup =
  | { kind: "loading" }
  | { kind: "off" } // no price API key on this site
  | { kind: "done"; matches: Match[]; error?: string };

const MINOR: Record<string, string> = { GBP: "pence", USD: "cents", EUR: "cents" };

export function Valuation({ table, company, ticker, pdfUrl, sampleQuote }: Props) {
  const cur = table.currency;
  const [quote, setQuote] = useState<Quote | null>(sampleQuote ?? null);
  const [lookup, setLookup] = useState<Lookup>(sampleQuote ? { kind: "done", matches: [] } : { kind: "loading" });
  const [manual, setManual] = useState(false);
  const [typed, setTyped] = useState("");
  const [inMinor, setInMinor] = useState(cur === "GBP");

  async function fetchPrice(params: Record<string, string>) {
    setLookup({ kind: "loading" });
    try {
      const res = await fetch(`/api/price?${new URLSearchParams(params)}`);
      const data = (await res.json()) as { configured: boolean; matches: Match[]; quote: Quote | null; error?: string };
      if (!data.configured) {
        setLookup({ kind: "off" });
        setManual(true);
        return;
      }
      setLookup((prev) => ({
        kind: "done",
        // Keep the earlier list of matches when the user picks one of them.
        matches: data.matches.length ? data.matches : prev.kind === "done" ? prev.matches : [],
        error: data.error,
      }));
      if (data.quote) setQuote(data.quote);
      else setManual(true);
    } catch {
      setLookup({ kind: "done", matches: [], error: "Couldn’t reach the share price service. Type the price in yourself." });
      setManual(true);
    }
  }

  useEffect(() => {
    if (sampleQuote) return;
    // Runs once per report; the lookup result arrives asynchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchPrice({ q: company, ticker, currency: cur });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function submitTyped(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(typed.replace(/[,£$€\s]/g, ""));
    if (!Number.isFinite(n) || n <= 0) return;
    setQuote({
      symbol: "",
      name: company,
      price: inMinor ? n / 100 : n,
      currency: cur,
      asOf: new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
      source: "manual",
    });
    setManual(false);
  }

  const v = quote ? valuation(table, quote) : null;
  const matches = lookup.kind === "done" ? lookup.matches : [];

  return (
    <>
      <p className="mb-5 max-w-[64ch] text-[0.9375rem] leading-relaxed text-slate">
        The report can’t say whether the shares are cheap, because it doesn’t know today’s share price. Below, the price is
        combined with the report’s figures. These numbers describe the price; they aren’t a judgement on it.
      </p>

      <div className="rounded-md border border-rule bg-paper/60 p-4">
        {lookup.kind === "loading" && <p className="text-sm text-slate">Looking up the latest share price…</p>}

        {quote && lookup.kind !== "loading" && (
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <div>
              <span className="text-sm text-slate">Share price used</span>
              <div className="num text-2xl font-medium tracking-tight">{perShare(quote.price, quote.currency)}</div>
            </div>
            <div className="text-right text-[0.8125rem] text-slate">
              {quote.source === "live" ? (
                <>
                  {quote.name} · {quote.symbol}
                  <br />
                  Closing price, {quote.asOf} (Alpha Vantage)
                </>
              ) : sampleQuote ? (
                <>Made-up price for the fictional sample</>
              ) : (
                <>Typed in by you, {quote.asOf}</>
              )}
            </div>
          </div>
        )}

        {lookup.kind === "done" && lookup.error && <p className="mt-2 text-sm text-amber">{lookup.error}</p>}
        {lookup.kind === "off" && (
          <p className="text-sm text-slate">Automatic share prices aren’t switched on for this site. Type in the current price.</p>
        )}

        {!sampleQuote && lookup.kind !== "loading" && (
          <div className="no-print mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            {matches.length > 1 && (
              <label className="flex items-center gap-2">
                <span className="text-slate">Not the right listing?</span>
                <select
                  className="max-w-[16rem] rounded-md border border-rule bg-sheet px-2 py-1"
                  value={quote?.symbol ?? ""}
                  onChange={(e) => {
                    const m = matches.find((x) => x.symbol === e.target.value);
                    if (m) void fetchPrice({ symbol: m.symbol, currency: m.currency, name: m.name });
                  }}
                >
                  {!matches.some((m) => m.symbol === quote?.symbol) && <option value="">Choose…</option>}
                  {matches.map((m) => (
                    <option key={m.symbol} value={m.symbol}>
                      {m.symbol} · {m.name} ({m.region})
                    </option>
                  ))}
                </select>
              </label>
            )}
            {!manual && (
              <button onClick={() => setManual(true)} className="underline decoration-rule underline-offset-2 hover:decoration-ink">
                Type a price instead
              </button>
            )}
          </div>
        )}

        {manual && !sampleQuote && (
          <form onSubmit={submitTyped} className="no-print mt-3 flex flex-wrap items-end gap-3 text-sm">
            <label className="block">
              <span className="text-slate">Current share price</span>
              <input
                inputMode="decimal"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder={inMinor ? "e.g. 2105" : "e.g. 21.05"}
                className="num mt-1 block w-32 rounded-md border border-rule bg-sheet px-3 py-1.5"
              />
            </label>
            {MINOR[cur] && (
              <select
                value={inMinor ? "minor" : "major"}
                onChange={(e) => setInMinor(e.target.value === "minor")}
                className="rounded-md border border-rule bg-sheet px-2 py-1.5"
                aria-label="Price unit"
              >
                <option value="minor">{MINOR[cur]}</option>
                <option value="major">{cur}</option>
              </select>
            )}
            {!MINOR[cur] && <span className="pb-2 text-slate">{cur}</span>}
            <button className="rounded-md bg-ink px-3.5 py-1.5 font-medium text-paper hover:bg-ink/90">Use this price</button>
          </form>
        )}
      </div>

      {v?.currencyMismatch && quote && (
        <p className="mt-4 text-sm text-amber">
          The shares trade in {quote.currency} but the accounts are in {cur}, so the ratios can’t be worked out without a
          currency conversion. Type the price in {cur} instead to see them.
        </p>
      )}

      {v && !v.currencyMismatch && v.rows.length === 0 && (
        <p className="mt-4 text-sm text-slate">
          The figures needed (earnings per share, dividend or number of shares) couldn’t be matched to the report.
        </p>
      )}

      {v && v.rows.length > 0 && (
        <div className="mt-5 grid gap-px overflow-hidden rounded-md border border-rule bg-rule sm:grid-cols-2">
          {v.rows.map((r) => (
            <div key={r.id} className="bg-sheet p-5">
              <div className="text-sm text-slate">
                <Term term={r.label.replace(/ \(P\/E\)$/, "")}>{r.label}</Term>
              </div>
              <div className="num mt-1 text-2xl font-medium tracking-tight">{r.value}</div>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink/85">
                <Glossed text={r.explanation} />
              </p>
              <details className="mt-1">
                <summary className="cursor-pointer text-[0.8125rem] text-slate underline decoration-rule underline-offset-2">
                  Figures used
                </summary>
                <Inputs inputs={r.inputs} pdfUrl={pdfUrl} />
              </details>
            </div>
          ))}
        </div>
      )}
      <p className="mt-3 text-[0.8125rem] text-slate">
        Based on {table.current} figures from the report. Share prices move every day, so these numbers will too.
      </p>
    </>
  );
}
