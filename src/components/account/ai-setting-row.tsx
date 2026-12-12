import type { ReactNode } from "react";

/** One job the AI does, in AI settings: a title (or its on/off switch), what it does in a plain sentence, and its buttons. */
export function AiRow({ title, sentence, children, note }: { title: ReactNode; sentence: ReactNode; children?: ReactNode; note?: ReactNode }) {
  return <li className="flex flex-wrap items-start justify-between gap-3 py-3">
    <div className="min-w-0 flex-1"><div className="font-semibold">{title}</div><p className="mt-1 text-xs text-muted">{sentence}</p>{note}</div>
    {children && <div className="flex shrink-0 flex-wrap gap-2">{children}</div>}
  </li>;
}
