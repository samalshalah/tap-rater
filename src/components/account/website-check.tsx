"use client";
import { useEffect, useState } from "react";
import { CircleAlert, CircleCheck, CircleX, Globe } from "lucide-react";
import type { WebsiteReport } from "@/lib/website-check";

/** Website check panel: what Google and AI assistants can read on the location's own website. Free. */
export function WebsiteCheck({ businessId }: { businessId: string }) {
  const [report, setReport] = useState<WebsiteReport | null | undefined>(undefined), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const endpoint = "/api/account/local/website-check";
  useEffect(() => {
    let live = true;
    fetch(`${endpoint}?businessId=${businessId}`, { cache: "no-store" }).then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error); if (live) setReport(d.report); })
      .catch((e) => live && setError(e instanceof Error ? e.message : "The website check is unavailable."));
    return () => { live = false; };
  }, [businessId]);
  async function run() {
    setBusy(true); setError("");
    try {
      const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "check", businessId }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error); setReport(d.report);
    } catch (e) { setError(e instanceof Error ? e.message : "The website check didn't finish."); } finally { setBusy(false); }
  }
  if (report === undefined && !error) return null;
  const host = report ? new URL(report.finalUrl).hostname.replace(/^www\./, "") : "";
  return <section className="tr-site-check" aria-labelledby="site-check-title">
    <header>
      <div><h3 id="site-check-title"><Globe size={16} aria-hidden="true" />Website check{host && <span> · {host}</span>}</h3>
        <p>What Google and AI assistants can read on your website. Free.{report ? ` Checked ${new Date(report.checkedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}.` : ""}</p></div>
      {report && !report.error && <strong className={"tr-site-score " + (report.score >= 80 ? "is-good" : report.score >= 50 ? "is-ok" : "is-bad")}>{report.score}<small>/100</small></strong>}
      <button type="button" className="tr-button-ghost" disabled={busy} onClick={run}>{busy ? "Checking…" : report ? "Check again" : "Check website"}</button>
    </header>
    {error && <p role="alert" className="tr-site-note">{error}</p>}
    {report?.error && <p role="alert" className="tr-site-note">{report.error}</p>}
    {report && !report.error && <ul>{report.findings.map((f) => <li key={f.id} className={"is-" + f.state}>
      {f.state === "pass" ? <CircleCheck size={18} aria-hidden="true" /> : f.state === "warn" ? <CircleAlert size={18} aria-hidden="true" /> : <CircleX size={18} aria-hidden="true" />}
      <div><strong>{f.label}</strong><p>{f.detail}</p></div>
    </li>)}</ul>}
  </section>;
}
