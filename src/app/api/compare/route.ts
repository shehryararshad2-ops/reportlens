import { askForJson, apiError, charsOf, checkAccess, cleanPages, fail, withMarkers } from "@/lib/claude";
import { COMPARE_PROMPT, comparisonSchema } from "@/lib/schema";
import { verifyComparison } from "@/lib/verify";
import type { Comparison, ComparisonResult } from "@/lib/types";

export const maxDuration = 300;

const MAX_PAGES = 70;
const MAX_CHARS = 110_000;

// Compares last year's report with this year's: what changed, and whether
// last year's promises were kept.
export async function POST(req: Request) {
  let body: { prior?: unknown; current?: unknown; priorFileName?: string; code?: string };
  try {
    body = await req.json();
  } catch {
    return fail(400, "The upload didn't arrive in a readable form. Try again.");
  }
  const denied = checkAccess(body.code);
  if (denied) return denied;

  const prior = cleanPages(body.prior);
  const current = cleanPages(body.current);
  if (prior.length === 0) {
    return fail(400, "No readable text was found in last year's PDF. Scanned reports aren't supported yet.");
  }
  if (current.length === 0) return fail(400, "This year's report pages are missing. Try again.");
  for (const set of [prior, current]) {
    if (set.length > MAX_PAGES || charsOf(set) > MAX_CHARS) {
      return fail(413, "One of the reports is larger than the tool can handle in one go.");
    }
  }

  const content =
    `LAST YEAR'S REPORT ("${body.priorFileName ?? "prior.pdf"}"), selected pages:\n\n${withMarkers(prior, "PRIOR PAGE")}` +
    `\n\n---\n\nTHIS YEAR'S REPORT, selected pages:\n\n${withMarkers(current, "CURRENT PAGE")}`;

  try {
    const comparison = await askForJson<Comparison>(COMPARE_PROMPT, comparisonSchema, content, 10000);
    const { checked, matched } = verifyComparison(comparison, prior, current);
    const result: ComparisonResult = {
      comparison,
      meta: { priorFileName: body.priorFileName ?? "prior.pdf", checked, matched },
    };
    return Response.json(result);
  } catch (err) {
    return apiError(err);
  }
}
