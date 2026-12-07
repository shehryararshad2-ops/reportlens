import { connection } from "next/server";
import { askForJson, apiError, charsOf, checkAccess, cleanPages, fail, MODEL, withMarkers } from "@/lib/claude";
import { FINANCIALS_PROMPT, financialsSchema, MEMO_PROMPT, memoSchema } from "@/lib/schema";
import { verifyFinancials, verifyMemo } from "@/lib/verify";
import type { AnalysisResult, Financials, Memo } from "@/lib/types";

// The AI calls can take a minute or more on a long report.
export const maxDuration = 300;

const MAX_PAGES = 90;
const MAX_CHARS = 220_000;

// Lets the upload page know whether to show the access code box.
export async function GET() {
  await connection(); // read the settings at request time, not at build time
  return Response.json({
    requiresCode: Boolean(process.env.ACCESS_CODE),
    configured: Boolean(process.env.ANTHROPIC_API_KEY),
  });
}

export async function POST(req: Request) {
  let body: { pages?: unknown; fileName?: string; totalPages?: number; code?: string };
  try {
    body = await req.json();
  } catch {
    return fail(400, "The upload didn't arrive in a readable form. Try again.");
  }
  const denied = checkAccess(body.code);
  if (denied) return denied;

  const pages = cleanPages(body.pages);
  if (pages.length === 0) {
    return fail(400, "No readable text was found in this PDF. Scanned reports (images of pages) aren't supported yet.");
  }
  if (pages.length > MAX_PAGES || charsOf(pages) > MAX_CHARS) {
    return fail(413, "This report is larger than the tool can handle in one go.");
  }

  const fileName = body.fileName ?? "report.pdf";
  const content = `Here are selected pages from the annual report "${fileName}".\n\n${withMarkers(pages)}`;

  try {
    // The written briefing and the copying-out of figures run side by side.
    const [memoRes, finRes] = await Promise.allSettled([
      askForJson<Memo>(MEMO_PROMPT, memoSchema, content, 12000),
      askForJson<Financials>(FINANCIALS_PROMPT, financialsSchema, content, 12000),
    ]);
    if (memoRes.status === "rejected") throw memoRes.reason;

    const memo = memoRes.value;
    const { checked, matched } = verifyMemo(memo, pages);

    // If the figures call failed, the memo still stands; the scorecard says
    // it couldn't be worked out.
    let financials: Financials = { currency: "", current_year: 0, figures: [] };
    if (finRes.status === "fulfilled") {
      financials = finRes.value;
      // A figure without a real number can't be checked or used.
      financials.figures = financials.figures.filter((f) => Number.isFinite(f.value));
    }
    else console.error("Figures extraction failed:", finRes.reason);
    const { checked: figuresChecked, usable: figuresUsable } = verifyFinancials(financials, pages);

    const result: AnalysisResult = {
      memo,
      financials,
      meta: {
        fileName,
        totalPages: body.totalPages ?? pages.length,
        pagesRead: pages.map((p) => p.page),
        model: MODEL,
        checked,
        matched,
        figuresChecked,
        figuresUsable,
      },
    };
    return Response.json(result);
  } catch (err) {
    return apiError(err);
  }
}
