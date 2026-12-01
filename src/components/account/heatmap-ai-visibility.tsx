"use client";
import { useEffect, useState } from "react";
import { CircleAlert, CircleCheck, CirclePlus, Sparkles } from "lucide-react";
import { buildAiFixes } from "@/lib/ai-fix-list";
import { WebsiteCheck } from "./website-check";
import { WorkspaceLoading } from "./workspace-ui";

type Source = { title: string; url: string; domain: string };
type Check = { keyword: string; engine: "chatgpt" | "gemini" | "perplexity" | "claude"; week: string; mentioned: boolean; position: number | null; businesses: string[]; sources: Source[]; answer: string };
type Snapshot = { businessName: string; website: string; keywords: string[]; checks: Check[]; thisWeek: string; listings: { directory: string; status: string; url: string }[] };
const engines = [["chatgpt", "ChatGPT"], ["gemini", "Gemini"], ["perplexity", "Perplexity"], ["claude", "Claude"]] as const;
const weekLabel = (week: string) => new Date(week.slice(0, 10) + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });

/** Summary of the latest and previous week for each keyword and AI. */
export function summarizeAiChecks(checks: Check[], keywords: string[]) {
  const weeks = [...new Set(checks.map((c) => c.week))].sort().reverse();
  const latest = weeks[0], previous = weeks[1];
  const cell = (keyword: string, engine: string, week?: string) => week ? checks.find((c) => c.keyword === keyword && c.engine === engine && c.week === week) : undefined;
  const rows = keywords.map((keyword) => ({ keyword, cells: engines.map(([engine]) => ({ engine, now: cell(keyword, engine, latest), before: cell(keyword, engine, previous) })) }));
  const totals = engines.map(([engine, label]) => ({ engine, label, mentioned: rows.filter((r) => r.cells.find((c) => c.engine === engine)?.now?.mentioned).length, checked: rows.filter((r) => r.cells.find((c) => c.engine === engine)?.now).length }));
  return { latest, rows, totals };
}

function Result({ check, before }: { check?: Check; before?: Check }) {
  if (!check) return <span className="tr-ai-pill is-empty">Not checked yet</span>;
  const trend = before && before.mentioned !== check.mentioned ? (check.mentioned ? " ↑" : " ↓") : "";
  return check.mentioned
    ? <span className="tr-ai-pill is-yes">{check.position ? `#${check.position}` : "Mentioned"}{trend}</span>
    : <span className="tr-ai-pill is-no">Not mentioned{trend}</span>;
}

/** AI visibility tab: does ChatGPT / Gemini recommend this business for its heat map keywords? */
export function HeatmapAiVisibility({ businessId }: { businessId: string }) {
  const [data, setData] = useState<Snapshot | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false), [notice, setNotice] = useState(""), [open, setOpen] = useState("");
  const endpoint = "/api/account/local/ai-visibility";
  async function load() { const r = await fetch(`${endpoint}?businessId=${businessId}`, { cache: "no-store" }); const d = await r.json(); if (!r.ok) throw new Error(d.error); setData(d); }
  useEffect(() => { load().catch((e) => setError(e.message)); }, [businessId]);
  async function checkNow() {
    setBusy(true); setError(""); setNotice("");
    try {
      const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "check", businessId }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error);
      setNotice(d.alreadyChecked ? "Already checked this week. Results update every Monday." : `Checked ${d.checked} question${d.checked === 1 ? "" : "s"}${d.failed ? `, ${d.failed} didn't answer and will be retried` : ""}.`);
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "The check didn't finish."); } finally { setBusy(false); }
  }
  if (!data && !error) return <WorkspaceLoading label="Loading AI visibility" />;
  const summary = data ? summarizeAiChecks(data.checks, data.keywords) : null;
  return <div className="tr-ai-visibility space-y-3">
    <section className="tr-ai-head">
      <div><h2><Sparkles size={16} aria-hidden="true" />AI visibility</h2><p>Every week we ask ChatGPT, Gemini, Perplexity and Claude “What are the best [keyword] in [your city]?” for each heat map keyword, with web search on, and check whether they recommend you.</p></div>
      <button type="button" className="tr-button-primary" disabled={busy || !data?.keywords.length} onClick={checkNow}>{busy ? "Asking the AIs… (up to 2 min)" : "Check now"}</button>
    </section>
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
    {error && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
    {data && !data.keywords.length && <p className="tr-ai-empty">Add heat map keywords first. AI visibility checks the same keywords.</p>}
    {summary && data && data.keywords.length > 0 && <>
      <div className="tr-ai-totals">{summary.totals.map((t) => <div key={t.engine}><span>{t.label}</span><strong>{t.checked ? `${t.mentioned} of ${t.checked}` : "—"}</strong><small>{t.checked ? "keywords recommend you" : "not checked yet"}</small></div>)}
        <div><span>Last checked</span><strong>{summary.latest ? `Week of ${weekLabel(summary.latest)}` : "—"}</strong><small>Checks run every Monday</small></div></div>
      {(() => {
        const fixes = buildAiFixes(data.checks.filter((c) => c.week.slice(0, 10) === summary.latest?.slice(0, 10)), data.listings, data.website);
        if (!fixes.length) return null;
        return <section className="tr-ai-fixes" aria-labelledby="ai-fixes-title">
          <header><h3 id="ai-fixes-title">What to do next</h3><span>From the websites the AIs used this week</span></header>
          <ul>{fixes.map((f) => <li key={f.kind + f.domain} className={"is-" + f.state}>
            {f.state === "ok" ? <CircleCheck size={18} aria-hidden="true" /> : f.state === "fix" ? <CircleAlert size={18} aria-hidden="true" /> : <CirclePlus size={18} aria-hidden="true" />}
            <div><strong>{f.title}</strong><p>{f.detail}</p></div>
            {f.url && <a href={f.url} target="_blank" rel="noreferrer">{f.state === "ok" || f.state === "fix" ? "Open" : "View site"}</a>}
          </li>)}</ul>
        </section>;
      })()}
      <WebsiteCheck businessId={businessId} />
      <section className="tr-ai-table" aria-label="AI visibility by keyword">
        <header><span>Keyword</span>{engines.map(([, label]) => <span key={label}>{label}</span>)}<span>Recommended instead</span></header>
        {summary.rows.map((row) => {
          const firstMiss = row.cells.find((c) => c.now && !c.now.mentioned)?.now ?? row.cells.find((c) => c.now)?.now;
          const isOpen = open === row.keyword;
          return <article key={row.keyword} className={isOpen ? "is-open" : ""}>
            <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? "" : row.keyword)}>
              <span className="tr-ai-keyword">{row.keyword}</span>
              {row.cells.map((c) => <span key={c.engine}><Result check={c.now} before={c.before} /></span>)}
              <span className="tr-ai-instead">{firstMiss?.businesses.slice(0, 3).join(" · ") || "—"}</span>
            </button>
            {isOpen && <div className="tr-ai-details">{row.cells.map((c) => <div key={c.engine}>
              <h3>{engines.find(([e]) => e === c.engine)?.[1]}</h3>
              {c.now ? <>
                <p className="tr-ai-answer">{c.now.answer.slice(0, 1200)}{c.now.answer.length > 1200 ? "…" : ""}</p>
                {c.now.sources.length > 0 && <p className="tr-ai-sources">Sources: {c.now.sources.slice(0, 8).map((s, i) => <span key={s.domain}>{i > 0 && " · "}<a href={s.url} target="_blank" rel="noreferrer">{s.domain}</a></span>)}</p>}
              </> : <p className="tr-ai-answer">Not checked yet.</p>}
            </div>)}</div>}
          </article>;
        })}
      </section>
      <p className="tr-ai-note">AI answers change from week to week, so watch the trend rather than one result. Most AIs pick businesses with many good reviews, a complete Google profile and listings on sites like Yelp, which is what Tap Rater helps you build.</p>
    </>}
  </div>;
}
