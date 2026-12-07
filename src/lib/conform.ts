// Makes an answer match its JSON schema: missing lists become empty, missing
// text becomes "", wrong types are converted, unknown enum values fall back
// to the first option, and extra fields are dropped. This means a slightly
// malformed answer can never crash the page.

export type Schema = {
  type?: string;
  properties?: Record<string, Schema>;
  items?: Schema;
  enum?: string[];
  anyOf?: Schema[];
  [key: string]: unknown;
};

export function conform(schema: Schema, value: unknown): unknown {
  if (schema.anyOf) {
    // Our only unions are "X or null".
    if (value === null || value === undefined) return null;
    const inner = schema.anyOf.find((s) => s.type !== "null") ?? {};
    const out = conform(inner, value);
    return typeof out === "number" && !Number.isFinite(out) ? null : out;
  }
  if (schema.enum) {
    return typeof value === "string" && schema.enum.includes(value) ? value : schema.enum[0];
  }
  switch (schema.type) {
    case "object": {
      const src = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
      const out: Record<string, unknown> = {};
      for (const [k, s] of Object.entries(schema.properties ?? {})) out[k] = conform(s, src[k]);
      return out;
    }
    case "array":
      return Array.isArray(value) ? value.map((v) => conform(schema.items ?? {}, v)) : [];
    case "string":
      return typeof value === "string" ? value : value === null || value === undefined ? "" : String(value);
    case "integer": {
      const n = typeof value === "number" ? value : Number(value);
      return Number.isFinite(n) ? Math.round(n) : 0;
    }
    case "number": {
      // Missing or blank is NaN, never 0: a made-up zero would look like a real figure.
      if (value === null || value === undefined || (typeof value === "string" && !value.trim())) return NaN;
      const n = typeof value === "number" ? value : Number(String(value).replace(/,/g, ""));
      return Number.isFinite(n) ? n : NaN;
    }
    case "boolean":
      return value === true || value === "true";
    default:
      return value;
  }
}
