import type { Check, Input, Status } from "@/lib/finance";
import { PageRef } from "./PageRef";
import { Glossed, Term } from "./Glossary";

// Colour is never the only signal: every status has its own symbol and word.
export const STATUS: Record<Status, { mark: string; label: string; tone: string; dot: string }> = {
  good: { mark: "✓", label: "Looks healthy", tone: "text-good", dot: "bg-good" },
  watch: { mark: "!", label: "Worth watching", tone: "text-amber", dot: "bg-amber" },
  concern: { mark: "✕", label: "A concern", tone: "text-risk", dot: "bg-risk" },
  neutral: { mark: "–", label: "For information", tone: "text-slate", dot: "bg-slate" },
  unknown: { mark: "?", label: "Not enough data", tone: "text-slate", dot: "bg-rule" },
};

export function StatusMark({ status, className = "" }: { status: Status; className?: string }) {
  const s = STATUS[status];
  return (
    <span
      aria-hidden
      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[0.6875rem] font-bold text-sheet ${s.dot} ${status === "unknown" ? "text-slate" : ""} ${className}`}
    >
      {s.mark}
    </span>
  );
}

export function Inputs({ inputs, pdfUrl }: { inputs: Input[]; pdfUrl?: string }) {
  if (!inputs.length) return null;
  return (
    <ul className="mt-2 space-y-1 text-[0.8125rem] text-slate">
      {inputs.map((i, n) => (
        <li key={n} className="flex flex-wrap items-baseline gap-x-2">
          <span>{i.label}</span>
          <span className="num font-medium text-ink">{i.value}</span>
          {i.page > 0 && <PageRef page={i.page} pdfUrl={pdfUrl} />}
        </li>
      ))}
    </ul>
  );
}

export function Scorecard({ checks, pdfUrl, leftOut }: { checks: Check[]; pdfUrl?: string; leftOut: number }) {
  const known = checks.filter((c) => c.status !== "unknown");
  const count = (s: Status) => known.filter((c) => c.status === s).length;

  if (known.length === 0) {
    return (
      <p className="text-slate">
        Not enough figures could be matched to the report to build the scorecard. This happens with scanned reports or
        unusual layouts. The written analysis below still applies.
      </p>
    );
  }

  return (
    <>
      <p className="mb-5 max-w-[64ch] text-[0.9375rem] leading-relaxed text-slate">
        Ten questions an owner would ask, answered with figures taken from the report. ReportLens does the maths itself
        rather than leaving it to the AI. Each colour follows a fixed rule you can open and read.
      </p>
      <div className="mb-6 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {(["good", "watch", "concern"] as Status[]).map((s) => (
          <span key={s} className="flex items-center gap-2">
            <StatusMark status={s} />
            <span>
              <span className="num font-semibold">{count(s)}</span>{" "}
              {s === "good" ? "look healthy" : s === "watch" ? "worth watching" : count(s) === 1 ? "concern" : "concerns"}
            </span>
          </span>
        ))}
      </div>

      <div className="divide-y divide-rule border-y border-rule">
        {checks.map((c) => (
          <details key={c.id} className="group py-4">
            <summary className="grid cursor-pointer list-none grid-cols-[auto_1fr] items-start gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr_auto]">
              <StatusMark status={c.status} className="mt-0.5" />
              <div>
                <div className="font-semibold leading-snug">{c.question}</div>
                <div className={`text-sm ${STATUS[c.status].tone}`}>
                  <span className="sr-only">{STATUS[c.status].label}: </span>
                  {c.verdict}
                </div>
                <span className="no-print text-[0.8125rem] text-slate underline decoration-rule underline-offset-2">
                  <span className="group-open:hidden">Show the working</span>
                  <span className="hidden group-open:inline">Hide the working</span>
                </span>
              </div>
              <div className="col-start-2 sm:col-start-auto sm:text-right">
                <div className="num text-xl font-medium tracking-tight">{c.value}</div>
                <div className="text-[0.8125rem] text-slate">
                  <Term term={c.measure}>{c.measure}</Term>
                  {c.prior && <span className="num"> · was {c.prior}</span>}
                </div>
              </div>
            </summary>
            <div className="mt-3 sm:pl-9">
              <p className="max-w-[64ch] leading-relaxed text-ink/85">
                <Glossed text={c.explanation} />
              </p>
              <Inputs inputs={c.inputs} pdfUrl={pdfUrl} />
              {c.rule && <p className="mt-2 text-[0.8125rem] italic text-slate">How the colour is decided: {c.rule}</p>}
            </div>
          </details>
        ))}
      </div>
      {leftOut > 0 && (
        <p className="mt-3 text-[0.8125rem] text-slate">
          {leftOut} figure{leftOut === 1 ? "" : "s"} the AI copied out couldn’t be found in the report text, so{" "}
          {leftOut === 1 ? "it was" : "they were"} left out of every calculation.
        </p>
      )}
    </>
  );
}
