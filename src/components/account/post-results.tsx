"use client";
import { useState } from "react";
import { BarChart3 } from "lucide-react";
import type { PostResults } from "@/lib/post-agent/results";

const change = (now: number, before: number) => now === before ? "same as before" : `${now > before ? "+" : ""}${now - before} vs the 30 days before`;
const rankText = (rank: number | null, previous: number | null) => {
  if (rank === null) return previous === null ? "Not tracked on the heat map" : "Not found in the latest scan";
  if (previous === null) return `Average rank ${rank}`;
  const moved = Math.round((previous - rank) * 10) / 10;
  return `Average rank ${rank} (${moved === 0 ? "no change" : moved > 0 ? `up ${moved}` : `down ${-moved}`})`;
};

/** Posts tab: what the last 30 days of posts did. Loads only when opened. */
export function PostResultsPanel({ businessId, endpoint }: { businessId: string; endpoint: string }) {
  const [results, setResults] = useState<PostResults | null>(null), [error, setError] = useState(""), [loading, setLoading] = useState(false);
  async function load() {
    if (results || loading) return; setLoading(true); setError("");
    try { const response = await fetch(`${endpoint}?businessId=${businessId}&view=results`, { cache: "no-store" }); const data = await response.json(); if (!response.ok) throw new Error(data.error); setResults(data); }
    catch (e) { setError(e instanceof Error ? e.message : "Results couldn't be loaded."); } finally { setLoading(false); }
  }
  return <details className="rounded-xl border border-line bg-white p-3 text-sm" onToggle={(e) => { if (e.currentTarget.open) load(); }}>
    <summary className="flex cursor-pointer items-center gap-2 font-semibold"><BarChart3 size={15} aria-hidden="true" />Results, last 30 days</summary>
    {loading && <p className="mt-2 text-xs text-muted">Loading…</p>}
    {error && <p role="alert" className="mt-2 text-xs text-amber-900">{error}</p>}
    {results && <div className="mt-2 grid gap-3">
      <ul className="grid gap-2 sm:grid-cols-4">
        <li className="rounded-lg bg-[#f6f8ff] p-2"><p className="text-xs text-muted">Posts on Google</p><p className="font-semibold">{results.published}{results.aiPublished ? <span className="text-xs font-normal text-muted"> ({results.aiPublished} by AI)</span> : null}</p><p className="text-xs text-muted">{change(results.published, results.previousPublished)}</p></li>
        {results.actions.map((action) => <li key={action.key} className="rounded-lg bg-[#f6f8ff] p-2"><p className="text-xs text-muted">{action.label}</p><p className="font-semibold">{action.now.toLocaleString()}</p><p className="text-xs text-muted">{change(action.now, action.before)}</p></li>)}
      </ul>
      {results.keywords.length > 0 && <div><p className="text-xs font-medium">Keywords</p><ul className="mt-1 grid gap-1 text-xs">{results.keywords.map((entry) => <li key={entry.keyword} className="flex flex-wrap justify-between gap-2 border-b border-line py-1"><span>{entry.keyword}</span><span className="text-muted">{entry.posts ? `${entry.posts} post${entry.posts === 1 ? "" : "s"}` : "Not in a post yet"} · {rankText(entry.rank, entry.previousRank)}</span></li>)}</ul></div>}
      <p className="text-xs text-muted">Google doesn’t report views for single posts. Calls, clicks and directions are for the whole profile{results.metricsThrough ? `, through ${new Date(`${results.metricsThrough}T12:00:00`).toLocaleDateString()}` : ""}. Visits from post buttons show in your website analytics under the campaign “gbp_post”.</p>
    </div>}
  </details>;
}
