import type { AnalysisResult, Kpi, Point, Risk, Severity, SwotPoint } from "@/lib/types";
import { PageRef } from "./PageRef";
import { CheckNote } from "./CheckNote";
import { Scorecard } from "./Scorecard";

type Props = {
  result: AnalysisResult;
  pdfUrl?: string;
  onReset: () => void;
};

const SECTIONS = [
  ["summary", "The short version"],
  ["health", "Health check"],
  ["case", "For and against"],
  ["figures", "Key figures"],
  ["risks", "Top risks"],
  ["flags", "Red flags"],
  ["swot", "SWOT"],
  ["watch", "What to watch next"],
] as const;

export function MemoView({ result, pdfUrl, onReset }: Props) {
  const { memo, meta } = result;
  const c = memo.company;

  return (
    <div className="mx-auto max-w-6xl px-5 pb-24 sm:px-8">
      <header className="no-print flex items-center justify-between gap-4 py-6">
        <button onClick={onReset} className="font-serif text-xl font-semibold tracking-tight">
          ReportLens
        </button>
        <div className="flex gap-2">
          <button
            onClick={() => window.print()}
            className="hidden rounded-md border border-rule bg-sheet px-3.5 py-2 text-sm font-medium hover:border-slate sm:block"
          >
            Save as PDF
          </button>
          <button
            onClick={onReset}
            className="rounded-md bg-ink px-3.5 py-2 text-sm font-medium text-paper hover:bg-ink/90"
          >
            <span className="sm:hidden">New report</span>
            <span className="hidden sm:inline">Analyse another report</span>
          </button>
        </div>
      </header>

      {meta.sample && (
        <p className="no-print mb-6 rounded-md border border-marker bg-marker/25 px-4 py-3 text-sm">
          This is a sample memo for a fictional company, so you can see what the tool produces. Upload a real annual report to get your own.
        </p>
      )}

      <div className="grid gap-10 lg:grid-cols-[13rem_1fr]">
        <aside className="no-print hidden lg:block">
          <nav className="sticky top-8 text-sm">
            <ul className="space-y-2 border-l border-rule">
              {SECTIONS.map(([id, label]) => (
                <li key={id}>
                  <a href={`#${id}`} className="-ml-px block border-l border-transparent pl-4 text-slate hover:border-ink hover:text-ink">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-10 space-y-4 text-[0.8125rem] leading-relaxed text-slate">
              <p>
                <span className="num block font-serif text-3xl text-ink">
                  {meta.matched}/{meta.checked}
                </span>
                quoted figures and risks found word for word in the report.
              </p>
              <p>
                Read {meta.pagesRead.length} of {meta.totalPages} pages, chosen for performance, risk and accounts content.
              </p>
            </div>
          </nav>
        </aside>

        <article className="print-flat rounded-lg border border-rule bg-sheet px-6 py-10 shadow-[0_1px_0_var(--color-rule)] sm:px-12">
          {/* Snapshot */}
          <p className="text-sm text-slate">{c.period}</p>
          <h1 className="mt-2 font-serif text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl">
            {c.name}
          </h1>
          <p className="mt-5 max-w-[62ch] font-serif text-lg leading-relaxed">
            {c.description} <PageRef page={c.page} pdfUrl={pdfUrl} />
          </p>
          <dl className="mt-6 grid grid-cols-1 gap-x-8 gap-y-3 border-t border-rule pt-5 text-sm sm:grid-cols-3">
            <Fact label="Sector" value={c.sector} />
            <Fact label="Headquarters" value={c.headquarters} />
            <Fact label="Reporting in" value={c.currency} />
          </dl>

          <Section id="summary" title="The short version">
            <ul className="space-y-4">
              {memo.summary.map((s, i) => (
                <li key={i} className="max-w-[64ch] font-serif text-[1.1875rem] leading-[1.6]">
                  <span className="marker-sweep draw-in" style={{ animationDelay: `${200 + i * 250}ms` }}>
                    {s.text}
                  </span>{" "}
                  <PageRef page={s.page} pdfUrl={pdfUrl} />
                </li>
              ))}
            </ul>
          </Section>

          <Section id="health" title="Health check">
            {memo.figures ? (
              <Scorecard figures={memo.figures} unit={c.currency} pdfUrl={pdfUrl} />
            ) : (
              <p className="text-slate">This memo was made before the health check existed.</p>
            )}
          </Section>

          {memo.investor && (
            <Section id="case" title="For and against">
              <div className="grid gap-px overflow-hidden rounded-md border border-rule bg-rule sm:grid-cols-2">
                <PointBox title="The case for" tone="text-good" points={memo.investor.case_for} pdfUrl={pdfUrl} />
                <PointBox title="The case against" tone="text-risk" points={memo.investor.case_against} pdfUrl={pdfUrl} />
              </div>
              <h3 className="mt-8 font-serif text-lg font-semibold">For this to be a good investment, you’d have to believe…</h3>
              <ul className="mt-3 max-w-[64ch] list-disc space-y-2 pl-5 font-serif text-lg leading-relaxed marker:text-slate">
                {memo.investor.must_believe.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </Section>
          )}

          <Section id="figures" title="Key figures">
            <div className="divide-y divide-rule border-y border-rule">
              {memo.kpis.map((k, i) => (
                <KpiRow key={i} kpi={k} pdfUrl={pdfUrl} />
              ))}
            </div>
          </Section>

          <Section id="risks" title="Top risks">
            <ol className="space-y-6">
              {memo.risks.map((r, i) => (
                <RiskItem key={i} risk={r} pdfUrl={pdfUrl} />
              ))}
            </ol>
          </Section>

          <Section id="flags" title="Red flags">
            {memo.red_flags.length === 0 ? (
              <p className="text-slate">No red flags found in the pages read. That isn’t a clean bill of health, just nothing that stood out.</p>
            ) : (
              <ul className="space-y-6">
                {memo.red_flags.map((f, i) => (
                  <RiskItem key={i} risk={f} pdfUrl={pdfUrl} />
                ))}
              </ul>
            )}
          </Section>

          <Section id="swot" title="SWOT">
            <div className="grid gap-px overflow-hidden rounded-md border border-rule bg-rule sm:grid-cols-2">
              <SwotBox title="Strengths" points={memo.swot.strengths} pdfUrl={pdfUrl} />
              <SwotBox title="Weaknesses" points={memo.swot.weaknesses} pdfUrl={pdfUrl} />
              <SwotBox title="Opportunities" points={memo.swot.opportunities} pdfUrl={pdfUrl} />
              <SwotBox title="Threats" points={memo.swot.threats} pdfUrl={pdfUrl} />
            </div>
          </Section>

          {memo.investor && (
            <Section id="watch" title="What to watch next">
              <p className="mb-4 max-w-[64ch] text-slate">Check these when the company next reports.</p>
              <ol className="space-y-4">
                {memo.investor.watch_next.map((w, i) => (
                  <li key={i} className="grid grid-cols-[2rem_1fr] gap-x-3">
                    <span className="num font-serif text-2xl leading-none text-slate">{i + 1}</span>
                    <div>
                      <div className="font-semibold">{w.metric}</div>
                      <p className="mt-0.5 max-w-[62ch] leading-relaxed text-ink/85">{w.why}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </Section>
          )}

          <footer className="mt-14 border-t border-rule pt-5 text-[0.8125rem] leading-relaxed text-slate">
            Generated by AI from {meta.fileName}, reading {meta.pagesRead.length} of {meta.totalPages} pages.{" "}
            {meta.matched} of {meta.checked} quoted figures and risks were matched word for word to the report text. Health check ratios are calculated in code from the report’s own figures. Check
            figures against the report before relying on them. This is general information, not financial advice, and
            never a recommendation to buy or sell.
          </footer>
        </article>
      </div>
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-14 scroll-mt-8 break-inside-avoid-page">
      <h2 className="mb-5 font-serif text-2xl font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-slate">{label}</dt>
      <dd className="mt-0.5 font-medium">{value}</dd>
    </div>
  );
}

function toNumber(v: string | null): number | null {
  if (!v) return null;
  const m = v.replace(/,/g, "").match(/-?\d+(\.\d+)?/);
  if (!m) return null;
  const negative = /^\s*\(|^\s*-|^\s*[£$€]\s*\(/.test(v);
  return Math.abs(parseFloat(m[0])) * (negative ? -1 : 1);
}

function KpiRow({ kpi, pdfUrl }: { kpi: Kpi; pdfUrl?: string }) {
  const now = toNumber(kpi.value);
  const before = toNumber(kpi.prior_value);
  const showBars = now !== null && before !== null && now >= 0 && before >= 0;
  const max = showBars ? Math.max(now!, before!) || 1 : 1;

  let changeTone = "text-slate";
  if (kpi.change_pct !== null && kpi.change_pct !== 0) {
    const up = kpi.change_pct > 0;
    changeTone = up === kpi.higher_is_better ? "text-good" : "text-risk";
  }

  return (
    <div className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 py-5 sm:grid-cols-[minmax(0,14rem)_1fr_auto]">
      <div>
        <div className="font-medium">{kpi.label}</div>
        <PageRef page={kpi.page} pdfUrl={pdfUrl} />
      </div>

      <div className="order-3 col-span-2 sm:order-none sm:col-span-1">
        {showBars && (
          <div className="space-y-1.5 pt-1.5" aria-hidden>
            <div className="h-2 rounded-full bg-ink" style={{ width: `${(now! / max) * 100}%` }} />
            <div className="h-2 rounded-full bg-rule" style={{ width: `${(before! / max) * 100}%` }} />
          </div>
        )}
        <CheckNote status={kpi.check} quote={kpi.quote} />
      </div>

      <div className="text-right">
        <div className="num text-2xl font-medium tracking-tight">{kpi.value}</div>
        <div className="num text-sm text-slate">
          {kpi.prior_value ? <>was {kpi.prior_value}</> : "No prior year figure"}
          {kpi.change_pct !== null && (
            <span className={`ml-2 font-medium ${changeTone}`}>
              {kpi.change_pct > 0 ? "+" : ""}
              {kpi.change_pct.toFixed(1)}%
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

const SEVERITY: Record<Severity, { label: string; tone: string; filled: number }> = {
  high: { label: "High", tone: "text-risk", filled: 3 },
  medium: { label: "Medium", tone: "text-amber", filled: 2 },
  low: { label: "Low", tone: "text-slate", filled: 1 },
};

function RiskItem({ risk, pdfUrl }: { risk: Risk; pdfUrl?: string }) {
  const s = SEVERITY[risk.severity] ?? SEVERITY.medium;
  return (
    <li className="grid grid-cols-[4.5rem_1fr] gap-x-5">
      <div className={`pt-1 text-sm font-medium ${s.tone}`}>
        <div className="flex gap-0.5" aria-hidden>
          {[1, 2, 3].map((n) => (
            <span key={n} className={`h-1.5 w-4 rounded-full ${n <= s.filled ? "bg-current" : "bg-rule"}`} />
          ))}
        </div>
        <span className="mt-1 block">{s.label}</span>
      </div>
      <div>
        <h3 className="font-semibold">
          {risk.title} <PageRef page={risk.page} pdfUrl={pdfUrl} />
        </h3>
        <p className="mt-1 max-w-[64ch] leading-relaxed text-ink/85">{risk.detail}</p>
        <CheckNote status={risk.check} quote={risk.quote} />
      </div>
    </li>
  );
}

function SwotBox({ title, points, pdfUrl }: { title: string; points: SwotPoint[]; pdfUrl?: string }) {
  return (
    <div className="bg-sheet p-5">
      <h3 className="mb-3 font-serif text-lg font-semibold">{title}</h3>
      <ul className="space-y-2.5 text-[0.9375rem] leading-relaxed">
        {points.map((p, i) => (
          <li key={i}>
            {p.text} <PageRef page={p.page} pdfUrl={pdfUrl} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function PointBox({ title, tone, points, pdfUrl }: { title: string; tone: string; points: Point[]; pdfUrl?: string }) {
  return (
    <div className="bg-sheet p-5">
      <h3 className={`mb-3 font-serif text-lg font-semibold ${tone}`}>{title}</h3>
      <ul className="space-y-2.5 text-[0.9375rem] leading-relaxed">
        {points.map((p, i) => (
          <li key={i}>
            {p.text} <PageRef page={p.page} pdfUrl={pdfUrl} />
          </li>
        ))}
      </ul>
    </div>
  );
}
