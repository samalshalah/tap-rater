"use client";
import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import type { WorkDone as Done } from "@/lib/location-results";

/** The rows of the card: what reached Google, in plain words. Empty when nothing did. */
export function workRows(done: Done) {
  const posts = done.aiPosts + done.yourPosts;
  return [
    posts > 0 && { key: "posts", value: posts, label: `${posts === 1 ? "Google post" : "Google posts"} went out`, detail: done.aiPosts ? `${done.aiPosts} written by the AI` : "" },
    done.replies > 0 && { key: "replies", value: done.replies, label: `${done.replies === 1 ? "Review reply" : "Review replies"} posted on Google`, detail: "" },
    done.photos > 0 && { key: "photos", value: done.photos, label: `${done.photos === 1 ? "Photo" : "Photos"} added to Google`, detail: "" },
  ].filter(Boolean) as { key: string; value: number; label: string; detail: string }[];
}

/** Print just the report (this card and Google's numbers below it); the browser's print dialog can save it as a PDF. */
function printReport() {
  document.body.classList.add("tr-printing-report");
  const done = () => { document.body.classList.remove("tr-printing-report"); window.removeEventListener("afterprint", done); };
  window.addEventListener("afterprint", done); window.print();
}

const periodLabel = (days: number) => days === 365 ? "last 12 months" : days === 180 ? "last 6 months" : `last ${days} days`;

/** Reports: what was done for this location over the period picked on Reports, above Google's own numbers. */
export function WorkDone({ businessId, businessName, days }: { businessId: string; businessName: string; days: number }) {
  const [done, setDone] = useState<Done | null>(null), [error, setError] = useState("");
  useEffect(() => {
    let active = true; setDone(null); setError("");
    fetch(`/api/account/post-agent?businessId=${businessId}&view=done&days=${days}`, { cache: "no-store" }).then(async (response) => {
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "This summary couldn't be loaded.");
      if (active && data.available !== false) setDone(data);
    }).catch((e) => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [businessId, days]);
  if (!done && !error) return null;
  const rows = done ? workRows(done) : [];
  return <section aria-labelledby="work-done-title" className="tr-card mb-4 p-4 text-sm">
    <p className="hidden text-base font-semibold print:block">{businessName} · Report from Tap Rater · {new Date().toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}</p>
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="work-done-title" className="font-semibold">What was done for you <span className="text-xs font-normal text-muted">· {periodLabel(days)}</span></h2>
      <button type="button" className="tr-button-ghost min-h-9 px-3 text-xs print:hidden" onClick={printReport}><Printer size={14} aria-hidden="true" />Print or save as PDF</button></div>
    {error && <p role="alert" className="mt-2 text-xs text-amber-900">{error}</p>}
    {done && !rows.length && <p className="mt-1 text-muted">Nothing went to Google in the {periodLabel(days)}. Turn on Google posts in Google Profile › AI settings, and approve review replies in Reviews.</p>}
    {rows.length > 0 && <ul className="mt-3 grid gap-3 sm:grid-cols-3">{rows.map((row) => <li key={row.key} className="rounded-lg border border-line p-3">
      <strong className="block text-xl">{row.value.toLocaleString()}</strong><span>{row.label}</span>{row.detail && <span className="block text-xs text-muted">{row.detail}</span>}</li>)}</ul>}
    {done && <p className="mt-3 text-xs text-muted">Google’s numbers for this location are below. They run a few days behind.</p>}
  </section>;
}
