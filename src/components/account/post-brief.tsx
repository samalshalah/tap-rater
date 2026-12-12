"use client";
import { useEffect, useState } from "react";
import { Globe, Plus, RefreshCw, Trash2 } from "lucide-react";
import { WorkspaceLoading } from "./workspace-ui";
import { WebsitePhotoImport } from "./website-photo-import";
import { briefKey } from "@/lib/post-brief/keys";
import type { BriefChoices, PostBrief } from "@/lib/post-brief/brief";

const field = "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm";
const endpoint = "/api/account/post-brief";
const toLines = (value: string) => value.split(/\r?\n/).map((v) => v.trim()).filter(Boolean);
const dated = (iso: string | null) => iso ? new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "";

/** What the AI post writer may say about this location: read from its website, reviewed by the client. */
export function PostBriefPanel({ businessId }: { businessId: string }) {
  const [brief, setBrief] = useState<PostBrief | null>(null), [choices, setChoices] = useState<BriefChoices | null>(null);
  const [busy, setBusy] = useState<"" | "scan" | "save">(""), [error, setError] = useState(""), [notice, setNotice] = useState(""), [dirty, setDirty] = useState(false);
  const [extraServices, setExtraServices] = useState(""), [extraProducts, setExtraProducts] = useState(""), [neverMention, setNeverMention] = useState("");
  async function load() {
    const response = await fetch(`${endpoint}?businessId=${businessId}`, { cache: "no-store" }); const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    setBrief(data); setChoices(data.choices); setDirty(false);
    setExtraServices(data.choices.extraServices.join("\n")); setExtraProducts(data.choices.extraProducts.join("\n")); setNeverMention(data.choices.neverMention.join("\n"));
  }
  useEffect(() => { setBrief(null); setError(""); setNotice(""); load().catch((e) => setError(e.message)); }, [businessId]);
  // After a photo import, refresh only which photos are in the library, so unsaved brief edits are kept.
  async function refreshImported() {
    const response = await fetch(`${endpoint}?businessId=${businessId}`, { cache: "no-store" }); const data = await response.json().catch(() => null);
    if (response.ok && data) setBrief((current) => current ? { ...current, imported: data.imported ?? [] } : current);
  }
  async function post(body: object) {
    const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ businessId, ...body }) });
    const data = await response.json(); if (!response.ok) throw new Error(data.error); return data;
  }
  async function scan() {
    if (dirty && !window.confirm("Scan now? Your unsaved changes here will be lost.")) return;
    setBusy("scan"); setError(""); setNotice("");
    try { const result = await post({ action: "scan" }); await load(); setNotice(`Read ${result.pagesRead} page${result.pagesRead === 1 ? "" : "s"}: ${result.services} services and ${result.products} products found. Untick anything that shouldn’t be in posts.`); }
    catch (e) { setError(e instanceof Error ? e.message : "The website couldn’t be scanned."); await load().catch(() => undefined); } finally { setBusy(""); }
  }
  async function save() {
    if (!brief || !choices) return; setBusy("save"); setError(""); setNotice("");
    const value: BriefChoices = { ...choices, extraServices: toLines(extraServices).slice(0, 30), extraProducts: toLines(extraProducts).slice(0, 50), neverMention: toLines(neverMention).slice(0, 30) };
    try { await post({ action: "save", version: brief.version, choices: value }); await load(); setNotice("Brief saved. AI posts will use it."); }
    catch (e) { setError(e instanceof Error ? e.message : "The brief couldn’t be saved."); } finally { setBusy(""); }
  }
  const edit = (next: Partial<BriefChoices>) => { setChoices((current) => current ? { ...current, ...next } : current); setDirty(true); setNotice(""); };
  const toggle = (key: string) => choices && edit({ hidden: choices.hidden.includes(key) ? choices.hidden.filter((k) => k !== key) : [...choices.hidden, key] });

  if (!brief || !choices) return error ? <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{error}</p> : <WorkspaceLoading label="Loading what the AI knows" />;
  if (!brief.available) return <p className="rounded-xl border border-dashed border-line p-6 text-sm text-muted">This is being set up. Check back soon.</p>;
  const blocked = choices.offers.some((o) => !o.title.trim()) ? "Give each offer a title before saving." : (choices.events ?? []).some((e) => !e.title.trim() || !e.startsOn) ? "Give each event a title and a date before saving." : "";
  const site = brief.site, scanned = brief.status === "ready" || site.services.length + site.products.length > 0;
  const list = (title: string, kind: "service" | "product" | "city", entries: { name: string; description?: string; price?: string; url?: string }[]) => entries.length > 0 && <fieldset className="text-sm"><legend className="font-semibold">{title} <span className="font-normal text-muted">({entries.length})</span></legend>
    <div className="mt-1 grid gap-1 sm:grid-cols-2">{entries.map((entry) => { const key = briefKey(kind, entry.name); return <label key={key} className="flex items-start gap-2 rounded-lg border border-line bg-white p-2"><input type="checkbox" className="mt-1" checked={!choices.hidden.includes(key)} onChange={() => toggle(key)} /><span className="min-w-0"><span className="font-medium">{entry.name}</span>{entry.price && <span className="text-muted"> · {entry.price}</span>}{entry.description && <span className="block text-xs text-muted line-clamp-2">{entry.description}</span>}</span></label>; })}</div></fieldset>;

  return <div className="space-y-4">
    <div className="tr-keyword-toolbar"><span className="flex min-w-0 items-center gap-2"><Globe size={15} aria-hidden="true" /><span className="truncate">{brief.website || "No website on this location"}</span>{brief.scannedAt && <span className="text-muted">· Scanned {dated(brief.scannedAt)} · {brief.pagesRead} pages</span>}</span>
      <button className="tr-button-ghost" disabled={Boolean(busy) || !brief.website || brief.status === "scanning"} onClick={scan}><RefreshCw size={15} aria-hidden="true" />{busy === "scan" ? "Reading website…" : scanned ? "Scan again" : "Scan website"}</button></div>
    {busy === "scan" && <p role="status" className="text-sm text-muted">Reading up to 30 pages and summarizing them. This takes about a minute.</p>}
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
    {error && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
    {brief.status === "failed" && brief.error && !error && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Last scan failed: {brief.error}</p>}
    {!scanned && brief.status !== "failed" && <div className="rounded-xl border border-dashed border-line p-6 text-center"><h3 className="font-semibold">Teach the AI about this business</h3><p className="mt-2 text-sm text-muted">Tap Rater reads the website’s public pages for services, products, cities and FAQs. AI posts use only these facts, plus anything you add below. The website is read again every month.</p></div>}
    {scanned && <>
      {site.summary && <p className="text-sm">{site.summary}</p>}
      {list("Services", "service", site.services)}
      {list("Products", "product", site.products)}
      {list("Cities and areas", "city", site.cities.map((name) => ({ name })))}
      {site.faqs.length > 0 && <details className="text-sm"><summary className="cursor-pointer font-semibold">Questions customers ask ({site.faqs.length})</summary><ul className="mt-2 grid gap-2">{site.faqs.map((faq) => { const key = briefKey("faq", faq.question); return <li key={key}><label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={!choices.hidden.includes(key)} onChange={() => toggle(key)} /><span><span className="font-medium">{faq.question}</span>{faq.answer && <span className="block text-xs text-muted">{faq.answer}</span>}</span></label></li>; })}</ul></details>}
      {(site.keywords.length > 0 || brief.keywords.length > 0) && <div className="text-sm"><p className="font-semibold">Keywords for posts</p><p className="mt-1 flex flex-wrap gap-1">{[...new Set([...brief.keywords, ...site.keywords])].map((keyword) => <span key={keyword} className="tr-card-status">{keyword}</span>)}</p><p className="mt-1 text-xs text-muted">Heat-map keywords come first. Each post uses one of these naturally.</p></div>}
      {(site.tone || site.highlights.length > 0) && <p className="text-xs text-muted">{site.tone && <>Tone: {site.tone}. </>}{site.highlights.length > 0 && <>Highlights: {site.highlights.join(" · ")}</>}</p>}
      <WebsitePhotoImport businessId={businessId} images={brief.images ?? []} imported={brief.imported ?? []} onImported={() => { refreshImported().catch(() => undefined); }} />
    </>}
    <fieldset disabled={Boolean(busy)} className="grid gap-3 rounded-xl border border-line bg-white p-4 text-sm">
      <legend className="px-1 font-semibold">Your additions</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>Services not on the website <span className="text-xs text-muted">(one per line)</span><textarea rows={3} className={field} value={extraServices} onChange={(e) => { setExtraServices(e.target.value); setDirty(true); }} /></label>
        <label>Products not on the website <span className="text-xs text-muted">(one per line)</span><textarea rows={3} className={field} value={extraProducts} onChange={(e) => { setExtraProducts(e.target.value); setDirty(true); }} /></label>
      </div>
      <div><p className="font-medium">Offers</p><p className="text-xs text-muted">AI never invents discounts. Posts mention only offers listed here, and only between their dates.</p>
        {choices.offers.map((offer, index) => <div key={index} className="mt-2 grid gap-2 rounded-lg border border-line p-2 sm:grid-cols-[1fr_1fr_auto]">
          <label className="text-xs">Offer<input required maxLength={120} className={field} value={offer.title} placeholder="e.g. $50 off your first cleaning" onChange={(e) => edit({ offers: choices.offers.map((o, i) => i === index ? { ...o, title: e.target.value } : o) })} /></label>
          <label className="text-xs">Terms<input maxLength={400} className={field} value={offer.details} placeholder="New patients only" onChange={(e) => edit({ offers: choices.offers.map((o, i) => i === index ? { ...o, details: e.target.value } : o) })} /></label>
          <button type="button" className="tr-button-ghost self-end" aria-label="Remove offer" onClick={() => edit({ offers: choices.offers.filter((_, i) => i !== index) })}><Trash2 size={14} aria-hidden="true" /></button>
          <label className="text-xs">Starts<input type="date" className={field} value={offer.startsOn} onChange={(e) => edit({ offers: choices.offers.map((o, i) => i === index ? { ...o, startsOn: e.target.value } : o) })} /></label>
          <label className="text-xs">Ends<input type="date" className={field} value={offer.endsOn} onChange={(e) => edit({ offers: choices.offers.map((o, i) => i === index ? { ...o, endsOn: e.target.value } : o) })} /></label>
          <label className="text-xs sm:col-span-2">Link (optional)<input type="url" pattern="https://.*" className={field} value={offer.url} placeholder="https://" onChange={(e) => edit({ offers: choices.offers.map((o, i) => i === index ? { ...o, url: e.target.value } : o) })} /></label>
          <label className="text-xs">Coupon code (optional)<input maxLength={40} className={field} value={offer.code ?? ""} placeholder="e.g. SPRING25" onChange={(e) => edit({ offers: choices.offers.map((o, i) => i === index ? { ...o, code: e.target.value } : o) })} /></label>
        </div>)}
        {choices.offers.length < 10 && <button type="button" className="tr-button-ghost mt-2" onClick={() => edit({ offers: [...choices.offers, { title: "", details: "", startsOn: "", endsOn: "", url: "", code: "" }] })}><Plus size={14} aria-hidden="true" />Add offer</button>}
      </div>
      <div><p className="font-medium">Events</p><p className="text-xs text-muted">Open houses, workshops, adoption days. Posted on Google as events from 3 weeks before.</p>
        {(choices.events ?? []).map((event, index) => {
          const set = (patch: Partial<typeof event>) => edit({ events: (choices.events ?? []).map((e, i) => i === index ? { ...e, ...patch } : e) });
          return <div key={index} className="mt-2 grid gap-2 rounded-lg border border-line p-2 sm:grid-cols-[1fr_1fr_auto]">
            <label className="text-xs">Event<input required maxLength={58} className={field} value={event.title} placeholder="e.g. Puppy open house" onChange={(e) => set({ title: e.target.value })} /></label>
            <label className="text-xs">Details<input maxLength={400} className={field} value={event.details} placeholder="Free nail trims, treats for every dog" onChange={(e) => set({ details: e.target.value })} /></label>
            <button type="button" className="tr-button-ghost self-end" aria-label="Remove event" onClick={() => edit({ events: (choices.events ?? []).filter((_, i) => i !== index) })}><Trash2 size={14} aria-hidden="true" /></button>
            <label className="text-xs">Date<input required type="date" className={field} value={event.startsOn} onChange={(e) => set({ startsOn: e.target.value })} /></label>
            <label className="text-xs">Ends (optional)<input type="date" className={field} value={event.endsOn} onChange={(e) => set({ endsOn: e.target.value })} /></label>
            <span />
            <label className="text-xs">Starts at (optional)<input type="time" className={field} value={event.startTime} onChange={(e) => set({ startTime: e.target.value })} /></label>
            <label className="text-xs">Ends at (optional)<input type="time" className={field} value={event.endTime} onChange={(e) => set({ endTime: e.target.value })} /></label>
            <span />
            <label className="text-xs sm:col-span-3">Link (optional)<input type="url" pattern="https://.*" className={field} value={event.url} placeholder="https://" onChange={(e) => set({ url: e.target.value })} /></label>
          </div>;
        })}
        {(choices.events ?? []).length < 10 && <button type="button" className="tr-button-ghost mt-2" onClick={() => edit({ events: [...(choices.events ?? []), { title: "", details: "", startsOn: "", endsOn: "", startTime: "", endTime: "", url: "" }] })}><Plus size={14} aria-hidden="true" />Add event</button>}
      </div>
      <label>Never mention <span className="text-xs text-muted">(one per line: services you stopped, competitors, words to avoid)</span><textarea rows={3} className={field} value={neverMention} onChange={(e) => { setNeverMention(e.target.value); setDirty(true); }} /></label>
      <label>Notes for the AI <span className="text-xs text-muted">(optional)</span><textarea rows={2} maxLength={500} className={field} value={choices.notes} placeholder="e.g. Family-owned since 1998. Mention free parking." onChange={(e) => edit({ notes: e.target.value })} /></label>
      <div className="flex flex-wrap items-center justify-end gap-2"><span className="text-xs text-muted">{blocked || (dirty ? "Unsaved changes" : "No changes to save")}</span><button type="button" className="tr-button-primary" disabled={Boolean(busy) || !dirty || Boolean(blocked)} onClick={save}>{busy === "save" ? "Saving…" : "Save"}</button></div>
    </fieldset>
  </div>;
}
