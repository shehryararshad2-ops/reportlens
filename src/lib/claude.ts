// Server-only helpers for calling the Claude API with a fixed JSON shape.

import Anthropic from "@anthropic-ai/sdk";
import type { PageText } from "./types";

export const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

export async function askForJson<T>(system: string, schema: { [key: string]: unknown }, content: string, maxTokens: number): Promise<T> {
  const client = new Anthropic();
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: maxTokens,
    system,
    output_config: { format: { type: "json_schema", schema } },
    messages: [{ role: "user", content }],
  });
  if (response.stop_reason === "max_tokens") {
    throw new Error("The answer was cut off because it was too long.");
  }
  const text = response.content.map((block) => (block.type === "text" ? block.text : "")).join("");
  return JSON.parse(text) as T;
}

export function cleanPages(pages: unknown): PageText[] {
  if (!Array.isArray(pages)) return [];
  return pages.filter(
    (p): p is PageText => Boolean(p) && Number.isInteger(p.page) && typeof p.text === "string",
  );
}

export const charsOf = (pages: PageText[]) => pages.reduce((n, p) => n + p.text.length, 0);

export const withMarkers = (pages: PageText[], label = "PAGE") =>
  pages.map((p) => `[${label} ${p.page}]\n${p.text}`).join("\n\n");

export function fail(status: number, message: string) {
  return Response.json({ error: message }, { status });
}

export function checkAccess(code: unknown): Response | null {
  if (!process.env.ANTHROPIC_API_KEY) {
    return fail(503, "The site owner hasn't added an Anthropic API key yet, so live analysis is off. Try the sample instead.");
  }
  if (process.env.ACCESS_CODE && code !== process.env.ACCESS_CODE) {
    return fail(401, "That access code isn't right. Ask the site owner for the current code.");
  }
  return null;
}

export function apiError(err: unknown): Response {
  console.error(err);
  // Shown to the user so a failure can be diagnosed without server logs.
  // API error messages never contain the key.
  const detail = (err instanceof Error ? err.message : String(err)).replace(/\s+/g, " ").slice(0, 300);
  if (err instanceof Anthropic.APIError) {
    if (err.status === 401) return fail(502, "The Anthropic API key was rejected. The site owner needs to check it in Vercel.");
    if (err.status === 429) return fail(429, "Too many analyses at once. Wait a minute and try again.");
    if (err.status === 529 || err.status === 503) return fail(503, "Claude is busy right now. Wait a minute and try again.");
    if (err.status === 400 && /credit/i.test(err.message)) {
      return fail(402, "The Anthropic account is out of credit. The site owner needs to top it up.");
    }
  }
  return fail(500, `The analysis failed partway through. Try again, and if it keeps failing, try a different report. (Details: ${detail})`);
}
