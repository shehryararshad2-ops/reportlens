import Anthropic from "@anthropic-ai/sdk";
import { memoSchema, SYSTEM_PROMPT } from "@/lib/schema";
import { verifyMemo } from "@/lib/verify";
import type { AnalysisResult, Memo, PageText } from "@/lib/types";

// The AI call can take a minute or more on a long report.
export const maxDuration = 300;

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
const MAX_PAGES = 90;
const MAX_CHARS = 220_000;

// Lets the upload page know whether to show the access code box.
export async function GET() {
  return Response.json({
    requiresCode: Boolean(process.env.ACCESS_CODE),
    configured: Boolean(process.env.ANTHROPIC_API_KEY),
  });
}

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return fail(503, "The site owner hasn't added an Anthropic API key yet, so live analysis is off. Try the sample memo instead.");
  }

  let body: { pages?: PageText[]; fileName?: string; totalPages?: number; code?: string };
  try {
    body = await req.json();
  } catch {
    return fail(400, "The upload didn't arrive in a readable form. Try again.");
  }

  if (process.env.ACCESS_CODE && body.code !== process.env.ACCESS_CODE) {
    return fail(401, "That access code isn't right. Ask the site owner for the current code.");
  }

  const pages = (body.pages ?? []).filter(
    (p) => Number.isInteger(p.page) && typeof p.text === "string",
  );
  const chars = pages.reduce((n, p) => n + p.text.length, 0);
  if (pages.length === 0) {
    return fail(400, "No readable text was found in this PDF. Scanned reports (images of pages) aren't supported yet.");
  }
  if (pages.length > MAX_PAGES || chars > MAX_CHARS) {
    return fail(413, "This report is larger than the tool can handle in one go.");
  }

  const reportText = pages.map((p) => `[PAGE ${p.page}]\n${p.text}`).join("\n\n");

  try {
    const client = new Anthropic();
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 8000,
      system: SYSTEM_PROMPT,
      output_config: { format: { type: "json_schema", schema: memoSchema } },
      messages: [
        {
          role: "user",
          content: `Here are selected pages from the annual report "${body.fileName ?? "report.pdf"}".\n\n${reportText}`,
        },
      ],
    });

    const text = response.content
      .map((block) => (block.type === "text" ? block.text : ""))
      .join("");
    const memo = JSON.parse(text) as Memo;
    const { checked, matched } = verifyMemo(memo, pages);

    const result: AnalysisResult = {
      memo,
      meta: {
        fileName: body.fileName ?? "report.pdf",
        totalPages: body.totalPages ?? pages.length,
        pagesRead: pages.map((p) => p.page),
        model: MODEL,
        checked,
        matched,
      },
    };
    return Response.json(result);
  } catch (err) {
    console.error(err);
    if (err instanceof Anthropic.APIError) {
      if (err.status === 401) return fail(502, "The Anthropic API key was rejected. The site owner needs to check it in Vercel.");
      if (err.status === 429) return fail(429, "Too many analyses at once. Wait a minute and try again.");
      if (err.status === 400 && /credit/i.test(err.message)) {
        return fail(402, "The Anthropic account is out of credit. The site owner needs to top it up.");
      }
    }
    return fail(500, "The analysis failed partway through. Try again, and if it keeps failing, try a different report.");
  }
}

function fail(status: number, message: string) {
  return Response.json({ error: message }, { status });
}
