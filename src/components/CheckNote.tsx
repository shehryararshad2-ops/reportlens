import type { CheckStatus } from "@/lib/types";

// Shows whether the AI's quote was actually found in the report text,
// with the quote itself one click away.
export function CheckNote({ status, quote, prefix }: { status?: CheckStatus; quote: string; prefix?: string }) {
  if (!status) return null;

  const text = {
    matched: "Matched to the report",
    "page-corrected": "Matched on a different page, reference fixed",
    "number-found": "Figure found on the page, wording not matched",
    "not-found": "Not matched, check by hand",
  }[status];

  const tone = status === "not-found" ? "text-amber" : "text-slate";
  const mark = status === "not-found" ? "!" : "✓";

  return (
    <details className={`group mt-1 text-[0.8125rem] ${tone}`}>
      <summary className="cursor-pointer list-none select-none">
        <span aria-hidden className="mr-1.5 inline-block w-3 text-center font-semibold">
          {mark}
        </span>
        {prefix && <span className="mr-1">{prefix}</span>}
        {text}
        <span className="no-print ml-1.5 underline decoration-rule underline-offset-2 group-open:hidden">
          Show source text
        </span>
      </summary>
      <blockquote className="mt-1.5 ml-[1.125rem] border-l-2 border-marker pl-3 font-serif text-[0.9375rem] italic text-ink">
        “{quote}”
      </blockquote>
    </details>
  );
}
