// A highlighter-marked page reference. Opens the uploaded PDF at that page
// when the original file is available in this browser session.

export function PageRef({ page, pdfUrl }: { page: number; pdfUrl?: string }) {
  const label = `p. ${page}`;
  const className =
    "marker num inline-block whitespace-nowrap px-1.5 text-[0.8125rem] font-medium leading-6 text-marker-ink";

  if (!pdfUrl) {
    return (
      <span className={className} title={`From page ${page} of the report`}>
        {label}
      </span>
    );
  }
  return (
    <a
      href={`${pdfUrl}#page=${page}`}
      target="_blank"
      rel="noreferrer"
      className={`${className} underline-offset-2 hover:underline`}
      title={`Open page ${page} of the report`}
    >
      {label}
    </a>
  );
}
