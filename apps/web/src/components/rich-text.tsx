import type { ReactNode } from "react";

const TOKEN = /`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*/g;

/**
 * Renders the tiny Markdown subset used in lesson content: `inline code`, **bold** and *emphasis*.
 * Content is authored by us, but we still never inject raw HTML.
 */
export function RichText({ text }: { text: string }) {
  const nodes: ReactNode[] = [];
  let cursor = 0;
  for (const match of text.matchAll(TOKEN)) {
    const [token] = match;
    const start = match.index;
    if (start > cursor) nodes.push(text.slice(cursor, start));
    nodes.push(renderToken(token, start));
    cursor = start + token.length;
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return <>{nodes}</>;
}

function renderToken(token: string, offset: number): ReactNode {
  if (token.startsWith("`")) {
    return (
      <code
        key={offset}
        className="rounded-md bg-surface-sunken px-1.5 py-0.5 font-mono text-[0.9em] text-brand-strong dark:text-brand"
      >
        {token.slice(1, -1)}
      </code>
    );
  }
  if (token.startsWith("**")) return <strong key={offset}>{token.slice(2, -2)}</strong>;
  return <em key={offset}>{token.slice(1, -1)}</em>;
}

export function CodeBlock({ code, className }: { code: string; className?: string }) {
  return (
    <pre
      className={`overflow-x-auto rounded-2xl border-2 border-line bg-surface-muted p-4 font-mono text-sm leading-relaxed ${className ?? ""}`}
    >
      <code>{code.replace(/\n$/, "")}</code>
    </pre>
  );
}
