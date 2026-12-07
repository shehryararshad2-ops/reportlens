"use client";

import { useRef } from "react";
import type { ChangeKind, ComparisonResult, Outcome, Side } from "@/lib/types";
import { CheckNote } from "./CheckNote";
import { Glossed } from "./Glossary";

export type CompareState =
  | { kind: "none"; error?: string }
  | { kind: "working"; fileName: string }
  | { kind: "done"; result: ComparisonResult; priorUrl?: string };

const KIND: Record<ChangeKind, string> = {
  new_risk: "New risk",
  removed_risk: "Risk dropped",
  strategy: "Strategy",
  tone: "Tone",
  numbers: "How figures are shown",
  other: "Other",
};

const OUTCOME: Record<Outcome, { label: string; mark: string; dot: string; tone: string }> = {
  delivered: { label: "Delivered", mark: "✓", dot: "bg-good", tone: "text-good" },
  partly: { label: "Partly delivered", mark: "~", dot: "bg-amber", tone: "text-amber" },
  missed: { label: "Missed", mark: "✕", dot: "bg-risk", tone: "text-risk" },
  not_mentioned: { label: "Not mentioned this year", mark: "?", dot: "bg-slate", tone: "text-slate" },
  too_early: { label: "Too early to tell", mark: "…", dot: "bg-rule", tone: "text-slate" },
};

// "p. 12 last year" / "p. 40 this year", opening the right PDF.
function SideRef({ side, which, url }: { side: Side; which: "last" | "this"; url?: string }) {
  if (side.page === 0) return null;
  const label = `p. ${side.page} ${which} year`;
  const cls = "marker num inline-block whitespace-nowrap px-1.5 text-[0.8125rem] font-medium leading-6 text-marker-ink";
  return url ? (
    <a href={`${url}#page=${side.page}`} target="_blank" rel="noreferrer" className={`${cls} hover:underline`}>
      {label}
    </a>
  ) : (
    <span className={cls}>{label}</span>
  );
}

export function AddPrior({ state, onAdd }: { state: CompareState; onAdd: (f: File) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  if (state.kind === "working") {
    return (
      <p className="rounded-md border border-rule bg-paper/60 p-4 text-sm" aria-live="polite">
        Comparing with {state.fileName}… this usually takes one to two minutes.
      </p>
    );
  }
  if (state.kind === "done") return null;
  return (
    <div className="no-print rounded-md border-2 border-dashed border-rule p-5">
      <p className="font-semibold">See what changed since last year, and whether promises were kept</p>
      <p className="mt-1 text-sm text-slate">
        Add the company’s previous annual report. ReportLens compares the two and checks last year’s plans against this
        year’s results.
      </p>
      <input
        ref={ref}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onAdd(f);
          e.target.value = "";
        }}
      />
      <button
        onClick={() => ref.current?.click()}
        className="mt-3 rounded-md border border-rule bg-sheet px-3.5 py-2 text-sm font-medium hover:border-slate"
      >
        Add last year’s report
      </button>
      {state.error && (
        <p role="alert" className="mt-3 border-l-2 border-risk pl-3 text-sm text-risk">
          {state.error}
        </p>
      )}
    </div>
  );
}

export function Changes({ result, priorUrl, pdfUrl }: { result: ComparisonResult; priorUrl?: string; pdfUrl?: string }) {
  const c = result.comparison;
  return (
    <>
      <p className="mb-5 max-w-[64ch] font-serif text-lg leading-relaxed">
        <span className="marker-sweep">
          <Glossed text={c.headline} />
        </span>
      </p>
      <p className="mb-5 text-sm text-slate">
        Compared with {result.meta.priorFileName} ({c.prior_period}).
      </p>
      {c.changes.length === 0 ? (
        <p className="text-slate">No meaningful changes were found between the two reports.</p>
      ) : (
        <ul className="space-y-6">
          {c.changes.map((ch, i) => (
            <li key={i} className="grid gap-x-5 sm:grid-cols-[8.5rem_1fr]">
              <div className="pt-0.5 text-[0.8125rem] font-medium uppercase tracking-wide text-slate">{KIND[ch.kind]}</div>
              <div>
                <h3 className="font-semibold">{ch.title}</h3>
                <p className="mt-1 max-w-[64ch] leading-relaxed text-ink/85">
                  <Glossed text={ch.detail} />
                </p>
                <div className="mt-1 flex flex-wrap gap-2">
                  <SideRef side={ch.prior} which="last" url={priorUrl} />
                  <SideRef side={ch.current} which="this" url={pdfUrl} />
                </div>
                {ch.prior.check && <CheckNote status={ch.prior.check} quote={ch.prior.quote} prefix="Last year:" />}
                {ch.current.check && <CheckNote status={ch.current.check} quote={ch.current.quote} prefix="This year:" />}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function Promises({ result, priorUrl, pdfUrl }: { result: ComparisonResult; priorUrl?: string; pdfUrl?: string }) {
  const list = result.comparison.promises;
  if (list.length === 0) {
    return <p className="text-slate">Last year’s report didn’t contain specific, checkable promises in the pages read.</p>;
  }
  const tally = (o: Outcome) => list.filter((p) => p.outcome === o).length;
  return (
    <>
      <p className="mb-5 max-w-[64ch] text-[0.9375rem] leading-relaxed text-slate">
        What management said last year they would do, checked against what this year’s report says happened. Judged by the
        AI from the two reports; open the quotes to check.
      </p>
      <div className="mb-6 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {(["delivered", "partly", "missed", "not_mentioned", "too_early"] as Outcome[])
          .filter((o) => tally(o) > 0)
          .map((o) => (
            <span key={o} className="flex items-center gap-2">
              <span aria-hidden className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[0.6875rem] font-bold text-sheet ${OUTCOME[o].dot}`}>
                {OUTCOME[o].mark}
              </span>
              <span>
                <span className="num font-semibold">{tally(o)}</span> {OUTCOME[o].label.toLowerCase()}
              </span>
            </span>
          ))}
      </div>
      <ul className="divide-y divide-rule border-y border-rule">
        {list.map((p, i) => {
          const o = OUTCOME[p.outcome];
          return (
            <li key={i} className="grid grid-cols-[auto_1fr] gap-x-4 py-4">
              <span aria-hidden className={`mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full text-[0.6875rem] font-bold text-sheet ${o.dot}`}>
                {o.mark}
              </span>
              <div>
                <div className="font-semibold leading-snug">{p.promise}</div>
                <div className={`text-sm font-medium ${o.tone}`}>{o.label}</div>
                <p className="mt-1 max-w-[64ch] leading-relaxed text-ink/85">
                  <Glossed text={p.evidence} />
                </p>
                <div className="mt-1 flex flex-wrap gap-2">
                  <SideRef side={p.prior} which="last" url={priorUrl} />
                  <SideRef side={p.current} which="this" url={pdfUrl} />
                </div>
                {p.prior.check && <CheckNote status={p.prior.check} quote={p.prior.quote} prefix="Promised:" />}
                {p.current.check && <CheckNote status={p.current.check} quote={p.current.quote} prefix="This year:" />}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
