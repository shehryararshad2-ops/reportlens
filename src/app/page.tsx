"use client";

import { useEffect, useRef, useState } from "react";
import { COMPARE_BUDGET, extractPages, PROMISE_SIGNALS, selectPages } from "@/lib/pages";
import { SAMPLE, SAMPLE_COMPARISON, SAMPLE_QUOTE } from "@/lib/sample";
import type { AnalysisResult, ComparisonResult, PageText } from "@/lib/types";
import { MemoView } from "@/components/MemoView";
import type { CompareState } from "@/components/Comparison";

type Stage = "reading" | "reading-prior" | "selecting" | "analysing";

type State =
  | { kind: "idle"; error?: string }
  | { kind: "working"; stage: Stage; done?: number; total?: number }
  | { kind: "done"; result: AnalysisResult };

const STEPS: { stage: Stage; label: string }[] = [
  { stage: "reading", label: "Reading the report" },
  { stage: "reading-prior", label: "Reading last year’s report" },
  { stage: "selecting", label: "Picking the pages that matter" },
  { stage: "analysing", label: "Analysing, calculating and checking every figure" },
];

function isPdf(f: File) {
  return f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({ error: "The server took too long to answer. Try again." }));
  if (!res.ok) throw new Error(data.error);
  return data as T;
}

export default function Home() {
  const [state, setState] = useState<State>({ kind: "idle" });
  const [file, setFile] = useState<File | null>(null);
  const [prior, setPrior] = useState<File | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string>();
  const [compare, setCompare] = useState<CompareState>({ kind: "none" });
  const currentPages = useRef<PageText[]>([]);
  const priorInputRef = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState("");
  const [server, setServer] = useState<{ requiresCode: boolean; configured: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/analyze")
      .then((r) => r.json())
      .then(setServer)
      .catch(() => setServer({ requiresCode: false, configured: false }));
  }, []);

  useEffect(() => () => {
    if (pdfUrl) URL.revokeObjectURL(pdfUrl);
  }, [pdfUrl]);

  const priorUrl = compare.kind === "done" ? compare.priorUrl : undefined;
  useEffect(() => () => {
    if (priorUrl) URL.revokeObjectURL(priorUrl);
  }, [priorUrl]);

  function choosePrior(f: File | undefined) {
    if (!f) return;
    if (!isPdf(f)) {
      setState({ kind: "idle", error: "Last year’s report needs to be a PDF too." });
      return;
    }
    setPrior(f);
  }

  // Compares last year's report with this year's. Runs alongside the main
  // analysis, or later when a report is added from the memo page.
  async function runCompare(priorFile: File, current: PageText[], priorPages?: PageText[]) {
    setCompare({ kind: "working", fileName: priorFile.name });
    try {
      const pages = priorPages ?? (await extractPages(priorFile, () => {}));
      const priorSel = selectPages(pages, PROMISE_SIGNALS, COMPARE_BUDGET);
      if (priorSel.length === 0) throw new Error("No readable text was found in last year’s PDF.");
      const currentSel = selectPages(current, PROMISE_SIGNALS, COMPARE_BUDGET);
      const result = await postJson<ComparisonResult>("/api/compare", {
        prior: priorSel,
        current: currentSel,
        priorFileName: priorFile.name,
        code,
      });
      setCompare({ kind: "done", result, priorUrl: URL.createObjectURL(priorFile) });
    } catch (err) {
      setCompare({ kind: "none", error: err instanceof Error ? err.message : "The comparison failed. Try again." });
    }
  }

  function choose(f: File | undefined) {
    if (!f) return;
    if (!isPdf(f)) {
      setState({ kind: "idle", error: "That file isn’t a PDF. Annual reports are usually on the company’s investor relations page as a PDF." });
      return;
    }
    setFile(f);
    setState({ kind: "idle" });
  }

  async function analyse() {
    if (!file) return;
    try {
      setCompare({ kind: "none" });
      setState({ kind: "working", stage: "reading", done: 0 });
      const pages = await extractPages(file, (done, total) => setState({ kind: "working", stage: "reading", done, total }));
      currentPages.current = pages;

      let priorPages: PageText[] | undefined;
      if (prior) {
        setState({ kind: "working", stage: "reading-prior", done: 0 });
        priorPages = await extractPages(prior, (done, total) =>
          setState({ kind: "working", stage: "reading-prior", done, total }),
        );
      }

      setState({ kind: "working", stage: "selecting" });
      const selected = selectPages(pages);
      if (selected.length === 0) {
        throw new Error("No readable text was found in this PDF. Scanned reports (images of pages) aren’t supported yet.");
      }

      setState({ kind: "working", stage: "analysing" });
      // The comparison runs at the same time and appears when it's ready.
      if (prior) void runCompare(prior, pages, priorPages);
      const data = await postJson<AnalysisResult>("/api/analyze", {
        pages: selected,
        fileName: file.name,
        totalPages: pages.length,
        code,
      });

      setPdfUrl(URL.createObjectURL(file));
      setState({ kind: "done", result: data });
      window.scrollTo(0, 0);
    } catch (err) {
      setCompare({ kind: "none" });
      setState({ kind: "idle", error: err instanceof Error ? err.message : "Something went wrong. Try again." });
    }
  }

  function reset() {
    setFile(null);
    setPrior(null);
    setPdfUrl(undefined);
    setCompare({ kind: "none" });
    currentPages.current = [];
    setState({ kind: "idle" });
    window.scrollTo(0, 0);
  }

  if (state.kind === "done") {
    const sample = Boolean(state.result.meta.sample);
    return (
      <MemoView
        result={state.result}
        pdfUrl={pdfUrl}
        onReset={reset}
        compare={sample ? { kind: "done", result: SAMPLE_COMPARISON } : compare}
        onAddPrior={(f) => {
          if (!isPdf(f)) {
            setCompare({ kind: "none", error: "Last year’s report needs to be a PDF." });
            return;
          }
          void runCompare(f, currentPages.current);
        }}
        sampleQuote={sample ? SAMPLE_QUOTE : undefined}
      />
    );
  }

  const working = state.kind === "working";
  const needsCode = server?.requiresCode && !code.trim();

  return (
    <main className="mx-auto max-w-5xl px-5 pb-24 sm:px-8">
      <header className="py-6">
        <span className="font-serif text-xl font-semibold tracking-tight">ReportLens</span>
      </header>

      <section className="grid gap-12 pt-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:pt-20">
        <div>
          <h1 className="font-serif text-[2.75rem] font-semibold leading-[1.05] tracking-tight sm:text-6xl">
            Understand a company before you{" "}
            <span className="marker-sweep draw-in">own its shares.</span>
          </h1>
          <p className="mt-6 max-w-[52ch] text-lg leading-relaxed text-slate">
            Upload a company’s annual report and get a plain-English health check, the share price in context, five-year
            trends, red flags and the case for and against. Every figure links to the page it came from. No tips, no
            verdicts: the facts, so you can decide.
          </p>
          <button
            onClick={() => setState({ kind: "done", result: SAMPLE })}
            className="mt-6 text-[0.9375rem] font-medium underline decoration-marker decoration-2 underline-offset-4 hover:decoration-ink"
          >
            See a sample
          </button>
        </div>

        <div>
          {!working ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                choose(e.dataTransfer.files[0]);
              }}
              className={`rounded-lg border-2 border-dashed bg-sheet p-8 transition-colors ${
                dragging ? "border-ink" : "border-rule"
              }`}
            >
              {file ? (
                <>
                  <p className="text-sm text-slate">Ready to analyse</p>
                  <p className="mt-1 break-words font-medium">{file.name}</p>
                  <p className="num text-sm text-slate">{(file.size / 1_000_000).toFixed(1)} MB</p>
                </>
              ) : (
                <>
                  <p className="font-serif text-xl font-semibold">Drop an annual report PDF here</p>
                  <p className="mt-1 text-sm text-slate">Text based PDFs from the company’s investor relations page work best.</p>
                </>
              )}

              {file && (
                <div className="mt-5 border-t border-rule pt-4 text-sm">
                  {prior ? (
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span>
                        <span className="text-slate">Last year’s report: </span>
                        <span className="break-words font-medium">{prior.name}</span>
                      </span>
                      <button onClick={() => setPrior(null)} className="text-slate underline decoration-rule underline-offset-2 hover:text-ink">
                        Remove
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        onClick={() => priorInputRef.current?.click()}
                        className="font-medium underline decoration-marker decoration-2 underline-offset-4 hover:decoration-ink"
                      >
                        Add last year’s report too (optional)
                      </button>
                      <p className="mt-1 text-slate">Unlocks “what changed since last year” and the promises tracker.</p>
                    </>
                  )}
                  <input
                    ref={priorInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    className="sr-only"
                    onChange={(e) => {
                      choosePrior(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </div>
              )}

              <input
                ref={inputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="sr-only"
                onChange={(e) => choose(e.target.files?.[0])}
              />

              {server?.requiresCode && file && (
                <label className="mt-5 block text-sm">
                  <span className="text-slate">Access code</span>
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-rule bg-paper px-3 py-2 text-ink"
                    autoComplete="off"
                  />
                </label>
              )}

              <div className="mt-6 flex flex-wrap gap-3">
                {file ? (
                  <>
                    <button
                      onClick={analyse}
                      disabled={needsCode}
                      className="rounded-md bg-ink px-4 py-2.5 text-sm font-medium text-paper hover:bg-ink/90 disabled:opacity-40"
                    >
                      Analyse report
                    </button>
                    <button
                      onClick={() => inputRef.current?.click()}
                      className="rounded-md border border-rule px-4 py-2.5 text-sm font-medium hover:border-slate"
                    >
                      Choose a different file
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => inputRef.current?.click()}
                    className="rounded-md bg-ink px-4 py-2.5 text-sm font-medium text-paper hover:bg-ink/90"
                  >
                    Choose a PDF
                  </button>
                )}
              </div>

              {state.kind === "idle" && state.error && (
                <p role="alert" className="mt-5 border-l-2 border-risk pl-3 text-sm text-risk">
                  {state.error}
                </p>
              )}
              {server && !server.configured && (
                <p className="mt-5 text-sm text-amber">
                  Live analysis isn’t switched on yet on this site. The sample memo still works.
                </p>
              )}
            </div>
          ) : (
            <div className="rounded-lg border border-rule bg-sheet p-8" aria-live="polite">
              <p className="font-serif text-xl font-semibold">Working on {file?.name}</p>
              <ol className="mt-6 space-y-4">
                {STEPS.filter((s) => prior || s.stage !== "reading-prior").map((s, i, steps) => {
                  const current = steps.findIndex((x) => x.stage === state.stage);
                  const status = i < current ? "done" : i === current ? "now" : "later";
                  return (
                    <li key={s.stage} className="flex gap-3">
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                          status === "done" ? "bg-ink text-paper" : status === "now" ? "bg-marker text-marker-ink" : "bg-rule text-slate"
                        }`}
                      >
                        {status === "done" ? "✓" : i + 1}
                      </span>
                      <div className={status === "later" ? "text-slate" : ""}>
                        {s.label}
                        {status === "now" && (s.stage === "reading" || s.stage === "reading-prior") && state.total && (
                          <span className="num block text-sm text-slate">
                            Page {state.done} of {state.total}
                          </span>
                        )}
                        {status === "now" && s.stage === "analysing" && (
                          <span className="block text-sm text-slate">
                            Usually takes one to two minutes.{prior ? " The comparison with last year follows shortly after." : ""}
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </div>
      </section>

      <section className="mt-24 border-t border-rule pt-10">
        <h2 className="font-serif text-2xl font-semibold tracking-tight">How it works</h2>
        <ol className="mt-6 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Your browser reads the PDF", "The text is pulled out on your device. Only the text of the pages that matter is sent for analysis, and nothing is stored."],
            ["The relevant pages are picked", "Highlights, strategy, principal risks, audit report and the accounts are kept. Most of the rest is skipped."],
            ["Claude reads it like an analyst", "It writes the plain-English analysis and copies the key figures out of the accounts, each with the page it came from."],
            ["The maths is done in code", "Every figure is checked against the page text. Only matched figures are used, and the ratios are calculated by ReportLens, not guessed by AI."],
          ].map(([title, body], i) => (
            <li key={title}>
              <span className="num font-serif text-3xl text-slate">{i + 1}</span>
              <h3 className="mt-2 font-semibold">{title}</h3>
              <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-slate">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <footer className="mt-24 text-sm text-slate">
        Built by Shehryar as a personal project. ReportLens gives information, not financial advice. AI output can be wrong, so check figures against the report before relying on them.
      </footer>
    </main>
  );
}
