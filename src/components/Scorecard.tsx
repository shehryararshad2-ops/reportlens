import type { Figures, FigureKey } from "@/lib/types";
import { buildScorecard, type Light } from "@/lib/scorecard";
import { PageRef } from "./PageRef";

const LIGHT: Record<Light, { dot: string; label: string; tone: string }> = {
  green: { dot: "bg-good", label: "Looks healthy", tone: "text-good" },
  amber: { dot: "bg-amber", label: "Worth watching", tone: "text-amber" },
  red: { dot: "bg-risk", label: "Concern", tone: "text-risk" },
  none: { dot: "bg-rule", label: "Not enough data", tone: "text-slate" },
};

const FIGURE_LABEL: Record<FigureKey, string> = {
  revenue: "Revenue",
  revenue_prior: "Revenue last year",
  operating_profit: "Operating profit",
  net_profit: "Profit for the year",
  operating_cash_flow: "Cash from operations",
  capex: "Capital spending",
  net_debt: "Net debt",
  interest_expense: "Finance costs",
  dividends_paid: "Dividends paid",
  shares: "Average shares",
  shares_prior: "Average shares last year",
};

export function Scorecard({ figures, unit, pdfUrl }: { figures: Figures; unit: string; pdfUrl?: string }) {
  const scores = buildScorecard(figures, unit);

  return (
    <div>
      <ul className="divide-y divide-rule border-y border-rule">
        {scores.map((s) => {
          const l = LIGHT[s.light];
          const used = s.sources.filter((k) => figures[k]);
          const unmatched = used.some((k) => figures[k]?.check === "not-found");
          return (
            <li key={s.id} className="py-5">
              <div className="grid grid-cols-[1.25rem_1fr_auto] items-baseline gap-x-3">
                <span aria-hidden className={`inline-block h-3 w-3 translate-y-0.5 rounded-full ${l.dot}`} />
                <div>
                  <h3 className="font-semibold">{s.title}</h3>
                  <p className={`text-sm font-medium ${l.tone}`}>{l.label}</p>
                </div>
                <div className="num text-right text-2xl font-medium tracking-tight">{s.headline}</div>
              </div>
              <p className="mt-2 ml-[2rem] max-w-[62ch] leading-relaxed">{s.verdict}</p>
              {unmatched && (
                <p className="mt-1 ml-[2rem] text-[0.8125rem] text-amber">
                  ! One of the figures behind this wasn’t matched word for word in the report. Check it by hand.
                </p>
              )}
              <details className="group mt-2 ml-[2rem] text-[0.875rem]">
                <summary className="no-print cursor-pointer list-none text-slate underline decoration-rule underline-offset-2 select-none">
                  <span className="group-open:hidden">Why it matters and how it’s worked out</span>
                  <span className="hidden group-open:inline">Hide working</span>
                </summary>
                <div className="mt-3 space-y-3 rounded-md bg-paper p-4">
                  <p className="max-w-[62ch] leading-relaxed text-ink/85">{s.why}</p>
                  {s.measures.length > 0 && (
                    <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1">
                      {s.measures.map((m) => (
                        <div key={m.label} className="contents">
                          <dt className="text-slate">{m.label}</dt>
                          <dd className="num text-right font-medium">{m.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {used.length > 0 && (
                    <p className="text-[0.8125rem] leading-relaxed text-slate">
                      From the report:{" "}
                      {used.map((k, i) => (
                        <span key={k}>
                          {i > 0 && ", "}
                          {FIGURE_LABEL[k]} <PageRef page={figures[k]!.page} pdfUrl={pdfUrl} />
                          {figures[k]!.check === "not-found" && <span className="text-amber"> (unmatched)</span>}
                        </span>
                      ))}
                      . Ratios calculated by ReportLens, not by the AI.
                    </p>
                  )}
                </div>
              </details>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 max-w-[64ch] text-[0.8125rem] leading-relaxed text-slate">
        Simple rules of thumb applied to this year’s accounts. What counts as healthy varies by sector, and they don’t
        suit banks or insurers. This isn’t financial advice.
      </p>
    </div>
  );
}
