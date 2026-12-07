"use client";

import { useEffect, useId, useRef, useState } from "react";

// Plain-English meanings, written once by hand so they are always right.
// Each entry: the words that trigger it, and what it means.
const ENTRIES: { terms: string[]; meaning: string }[] = [
  { terms: ["revenue", "turnover"], meaning: "The total money a company takes from customers before any costs are paid." },
  { terms: ["operating profit", "operating loss"], meaning: "What’s left from sales after the costs of running the business (staff, stock, rent, marketing), before interest and tax." },
  { terms: ["operating margin", "margin", "margins"], meaning: "Operating profit as a percentage of sales: how many pence of every £1 of sales the business keeps." },
  { terms: ["profit before tax", "pre-tax profit"], meaning: "Profit after all costs including interest, but before corporation tax." },
  { terms: ["statutory"], meaning: "The official figure, calculated under accounting rules. Compare with “adjusted” figures, which the company chooses itself." },
  { terms: ["adjusted", "underlying"], meaning: "A figure the company has adjusted by removing costs or gains it calls one-offs. Not wrong, but chosen by management, so check what was taken out." },
  { terms: ["EBITDA"], meaning: "Earnings before interest, tax, depreciation and amortisation: profit before several real costs. Often used to make profit look bigger." },
  { terms: ["earnings per share", "EPS"], meaning: "Profit for shareholders divided by the number of shares: how much profit each share earned." },
  { terms: ["dividend", "dividends"], meaning: "Cash the company pays out to its shareholders, usually twice a year. It can be raised, cut or stopped." },
  { terms: ["dividend cover"], meaning: "Earnings per share divided by dividend per share. Above 1 means profit paid for the dividend; below 1 means it paid out more than it earned." },
  { terms: ["dividend yield"], meaning: "The yearly dividend as a percentage of the share price: the cash income you’d get from each £100 invested." },
  { terms: ["free cash flow"], meaning: "Cash from running the business minus spending on new equipment, sites and software. The cash genuinely free for dividends, buybacks or paying debt." },
  { terms: ["cash conversion"], meaning: "How much of the company’s profit actually arrived as cash. Profit can be shaped by accounting choices; cash is harder to fake." },
  { terms: ["capex", "capital expenditure", "investment spending"], meaning: "Money spent on long-lasting things like stores, factories, equipment and software." },
  { terms: ["net debt"], meaning: "Borrowings minus cash. If cash is bigger than borrowings, the company has “net cash” instead." },
  { terms: ["net cash"], meaning: "Cash minus borrowings, when cash is the bigger of the two." },
  { terms: ["borrowings"], meaning: "Money the company has borrowed: bank loans and bonds it must repay with interest." },
  { terms: ["lease", "leases", "lease liabilities", "lease commitments"], meaning: "Future rent the company is contractually committed to paying, mainly for shops, offices and equipment. Accounting rules count it as a kind of debt." },
  { terms: ["interest cover"], meaning: "Operating profit divided by interest costs: how many times over profit could pay the interest bill." },
  { terms: ["current ratio"], meaning: "Short-term assets (cash, stock, money owed by customers) divided by bills due within a year." },
  { terms: ["P/E", "price to earnings"], meaning: "Share price divided by earnings per share: how many years of today’s profit you are paying for. Higher means buyers expect more growth or see less risk." },
  { terms: ["earnings yield"], meaning: "Earnings per share divided by the share price: the P/E turned upside down, shown as a percentage." },
  { terms: ["market value", "market cap", "market capitalisation"], meaning: "Share price × number of shares: what the stock market says the whole company is worth today." },
  { terms: ["book value"], meaning: "What the accounts say belongs to shareholders: everything the company owns minus everything it owes." },
  { terms: ["dilution", "diluted"], meaning: "When a company issues new shares, each existing share owns a smaller slice of the business." },
  { terms: ["buyback", "buybacks", "share buyback"], meaning: "The company buying its own shares and cancelling them, so each remaining share owns a bigger slice." },
  { terms: ["going concern"], meaning: "The auditor’s judgement on whether the company can keep operating for at least the next 12 months. Any doubt here is serious." },
  { terms: ["material uncertainty"], meaning: "Auditor language meaning there is real doubt about something important, often whether the company can keep going." },
  { terms: ["impairment", "impairments", "write-down"], meaning: "Reducing the value of something on the books because it’s worth less than thought, e.g. a business that was overpaid for." },
  { terms: ["related party", "related parties"], meaning: "Deals between the company and its own directors, big shareholders or their businesses. Legal, but worth checking they’re fair." },
  { terms: ["covenant", "covenants"], meaning: "Conditions attached to a loan, such as keeping debt below a set multiple of profit. Breaking one can let lenders demand their money back." },
  { terms: ["auditor"], meaning: "The independent accounting firm that checks the company’s accounts each year and signs an opinion on them." },
  { terms: ["guidance"], meaning: "What management tells investors to expect for the coming year." },
  { terms: ["receivables", "trade receivables"], meaning: "Money customers owe the company for things already sold." },
  { terms: ["SWOT"], meaning: "Strengths, Weaknesses, Opportunities and Threats: a simple way to sum up a business’s position." },
];

const LOOKUP = new Map<string, string>();
for (const e of ENTRIES) for (const t of e.terms) LOOKUP.set(t.toLowerCase(), e.meaning);

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const PATTERN = new RegExp(
  `(?<![\\w-])(${[...LOOKUP.keys()].sort((a, b) => b.length - a.length).map(escape).join("|")})(?![\\w-])`,
  "gi",
);

export function meaningOf(term: string): string | undefined {
  return LOOKUP.get(term.toLowerCase());
}

// A word with a dotted underline that shows its meaning on tap, hover or focus.
export function Term({ children, term }: { children: React.ReactNode; term?: string }) {
  const word = term ?? (typeof children === "string" ? children : "");
  const meaning = meaningOf(word);
  const [open, setOpenRaw] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  // Open the meaning towards whichever side has room, so it never runs off screen.
  const setOpen = (v: boolean) => {
    if (v && ref.current) {
      const r = ref.current.getBoundingClientRect();
      setAlignRight(r.left + 300 > window.innerWidth);
    }
    setOpenRaw(v);
  };
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpenRaw(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  if (!meaning) return <>{children}</>;
  return (
    <span ref={ref} className="relative inline" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onClick={() => setOpen(true)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="cursor-help underline decoration-slate/60 decoration-dotted decoration-1 underline-offset-[3px] hover:decoration-ink"
      >
        {children}
      </button>
      {open && (
        <span
          role="tooltip"
          id={id}
          className={`absolute ${alignRight ? "right-0" : "left-0"} top-full z-30 mt-1.5 block w-[min(18rem,80vw)] rounded-md border border-rule bg-ink px-3 py-2.5 text-left font-sans text-[0.8125rem] font-normal not-italic leading-snug text-paper shadow-lg`}
        >
          <span className="mb-0.5 block font-semibold first-letter:uppercase">{word}</span>
          {meaning}
        </span>
      )}
    </span>
  );
}

// Wraps the first mention of each known finance term in a text with <Term>.
export function Glossed({ text, seen }: { text: string; seen?: Set<string> }) {
  const used = seen ?? new Set<string>();
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(PATTERN)) {
    const key = meaningOf(m[0])!;
    if (used.has(key)) continue;
    used.add(key);
    parts.push(text.slice(last, m.index));
    parts.push(
      <Term key={m.index} term={m[0]}>
        {m[0]}
      </Term>,
    );
    last = m.index! + m[0].length;
  }
  parts.push(text.slice(last));
  return <>{parts}</>;
}
