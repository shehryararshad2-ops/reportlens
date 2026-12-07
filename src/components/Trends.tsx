"use client";

import { useState } from "react";
import { money, pctPlain, type Series } from "@/lib/finance";
import { Term } from "./Glossary";

// Small multiples: one chart per measure, each on its own scale, so no chart
// ever needs two axes. One colour throughout; values sit in the tooltip and
// the table view, with only the latest year labelled.

const W = 280;
const H = 150;
const PAD = { top: 22, bottom: 24, left: 8, right: 8 };
const BAR = 24;
const R = 4;

function fmt(s: Series, v: number, cur: string) {
  return s.format === "percent" ? pctPlain(v) : money(v, cur);
}

// A column with a rounded data end and a square end on the baseline.
function bar(x: number, y0: number, y1: number, w: number) {
  const up = y1 < y0;
  const h = Math.abs(y1 - y0);
  const r = Math.min(R, h, w / 2);
  if (h < 0.5) return `M${x},${y0}h${w}`;
  return up
    ? `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`
    : `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`;
}

function Chart({ s, cur }: { s: Series; cur: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const vals = s.points.map((p) => p.value);
  const lo = Math.min(0, ...vals);
  const hi = Math.max(0, ...vals);
  const span = hi - lo || 1;
  const y = (v: number) => PAD.top + ((hi - v) / span) * (H - PAD.top - PAD.bottom);
  const slot = (W - PAD.left - PAD.right) / s.points.length;
  const x = (i: number) => PAD.left + slot * i + (slot - BAR) / 2;
  const last = s.points.length - 1;
  const first = s.points[0];
  const end = s.points[last];

  let change = "";
  if (s.format === "money" && first.value > 0 && end.value > 0) {
    const g = end.value / first.value - 1;
    change = `${g >= 0 ? "Up" : "Down"} ${pctPlain(Math.abs(g), 0)} since ${first.year}`;
  } else if (s.format === "percent") {
    const d = (end.value - first.value) * 100;
    change = `${d >= 0 ? "Up" : "Down"} ${Math.abs(d).toFixed(1)} points since ${first.year}`;
  }

  return (
    <figure className="bg-sheet p-4">
      <figcaption>
        <div className="font-semibold">
          <Term term={s.title}>{s.title}</Term>
        </div>
        <div className="text-[0.8125rem] text-slate">{s.note}</div>
      </figcaption>
      <div className="relative mt-2">
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={`${s.title} by year`}>
          <line x1={PAD.left} x2={W - PAD.right} y1={y(0)} y2={y(0)} className="stroke-rule" strokeWidth={1} />
          {s.points.map((p, i) => (
            <g key={p.year}>
              <path
                d={bar(x(i), y(0), y(p.value), BAR)}
                className={i === hover ? "fill-ink" : i === last ? "fill-ink" : "fill-ink/35"}
              />
              <text x={x(i) + BAR / 2} y={H - 6} textAnchor="middle" className="fill-slate text-[11px]">
                {p.year}
              </text>
              {/* Hit target: the whole column slot, bigger than the bar. */}
              <rect
                x={PAD.left + slot * i}
                y={0}
                width={slot}
                height={H}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onClick={() => setHover(i)}
              />
            </g>
          ))}
          {hover === null && (
            <text
              x={x(last) + BAR / 2}
              y={end.value >= 0 ? y(end.value) - 6 : y(end.value) + 14}
              textAnchor={last === 0 ? "middle" : "end"}
              dx={BAR / 2}
              className="num fill-ink text-[11px] font-medium"
            >
              {fmt(s, end.value, cur)}
            </text>
          )}
        </svg>
        {hover !== null && (
          <div
            className="pointer-events-none absolute top-0 rounded bg-ink px-2 py-1 text-[0.75rem] text-paper shadow"
            style={{ left: `${((x(hover) + BAR / 2) / W) * 100}%`, transform: `translateX(${hover === last ? "-90%" : hover === 0 ? "-10%" : "-50%"})` }}
          >
            <span className="num font-semibold">{fmt(s, s.points[hover].value, cur)}</span> in {s.points[hover].year} · p.{" "}
            {s.points[hover].page}
          </div>
        )}
      </div>
      {change && <p className="mt-1 text-[0.8125rem] text-slate">{change}</p>}
    </figure>
  );
}

export function Trends({ series, currency }: { series: Series[]; currency: string }) {
  if (series.length === 0) {
    return (
      <p className="text-slate">
        Fewer than two years of matching figures were found, so there’s no trend to draw. Reports with a “five-year
        record” page give the fullest picture.
      </p>
    );
  }
  const years = [...new Set(series.flatMap((s) => s.points.map((p) => p.year)))].sort();
  return (
    <>
      <div className="grid gap-px overflow-hidden rounded-md border border-rule bg-rule sm:grid-cols-2">
        {series.map((s) => (
          <Chart key={s.id} s={s} cur={currency} />
        ))}
        {series.length % 2 === 1 && <div aria-hidden className="hidden bg-sheet sm:block" />}
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-slate underline decoration-rule underline-offset-2">Show as a table</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="num w-full min-w-[28rem] text-left text-[0.8125rem]">
            <thead>
              <tr className="border-b border-rule text-slate">
                <th className="py-1.5 pr-3 font-medium">Measure</th>
                {years.map((y) => (
                  <th key={y} className="py-1.5 pr-3 text-right font-medium">
                    {y}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {series.map((s) => (
                <tr key={s.id} className="border-b border-rule/60">
                  <td className="py-1.5 pr-3">{s.title}</td>
                  {years.map((y) => {
                    const p = s.points.find((q) => q.year === y);
                    return (
                      <td key={y} className="py-1.5 pr-3 text-right">
                        {p ? fmt(s, p.value, currency) : "—"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
