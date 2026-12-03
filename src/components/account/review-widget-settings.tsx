"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Copy, Code2 } from "lucide-react";
import type { WidgetSnapshot } from "@/lib/review-widget";

const endpoint = "/api/account/reviews/widget";

async function post(body: Record<string, unknown>) {
  const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Could not save. Please try again.");
  return d;
}

/** Website Widget: show the business's Google reviews on its own website. */
export function ReviewWidgetSettings({ businessId }: { businessId: string }) {
  const [data, setData] = useState<WidgetSnapshot | null>(null), [error, setError] = useState("");
  const load = useCallback(async () => {
    const r = await fetch(`${endpoint}?businessId=${businessId}`, { cache: "no-store" });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error);
    setData(d);
  }, [businessId]);
  useEffect(() => { load().catch((e) => setError(e instanceof Error ? e.message : "The website widget is unavailable.")); }, [load]);
  if (error && !data) return <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-800">{error}</p>;
  if (!data) return <p role="status" className="text-sm text-muted">Loading…</p>;
  return <ReviewWidget businessId={businessId} data={data} reload={load} />;
}

function WidgetPreview({ html }: { html: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = el.shadowRoot || el.attachShadow({ mode: "open" });
    root.innerHTML = html;
  }, [html]);
  return <div ref={ref} className="rounded-lg border border-dashed border-line p-3" />;
}

function ReviewWidget({ businessId, data, reload }: { businessId: string; data: WidgetSnapshot; reload: () => Promise<void> }) {
  const [form, setForm] = useState({ enabled: data.enabled, minStars: data.minStars, count: data.count, theme: data.theme });
  const [busy, setBusy] = useState(false), [notice, setNotice] = useState(""), [error, setError] = useState("");
  const dirty = form.enabled !== data.enabled || form.minStars !== data.minStars || form.count !== data.count || form.theme !== data.theme;
  async function save() {
    setBusy(true); setError(""); setNotice("");
    try { await post({ businessId, ...form }); await reload(); setNotice(form.enabled ? "Saved. Your website shows the new settings within 10 minutes." : "Saved. The widget is off and shows nothing on your website."); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not save."); } finally { setBusy(false); }
  }
  return <section className="tr-grow-card" aria-labelledby="review-widget-title">
    <header><h2 id="review-widget-title"><Code2 size={16} aria-hidden="true" />Reviews on your website</h2>
      <span>{data.enabled ? "On" : "Off"} · free</span></header>
    <div className="tr-grow-body space-y-3">
      <p className="text-sm text-muted">Show your latest Google reviews on your own website, with your overall rating and a &ldquo;Write a review&rdquo; button. It updates by itself as new reviews come in.</p>
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} />Show on my website</label>
        <label className="grid gap-1">Reviews to show<select className="tr-input" value={form.minStars} onChange={(e) => setForm({ ...form, minStars: Number(e.target.value) })}>
          <option value={1}>All ratings</option><option value={3}>3★ and up</option><option value={4}>4★ and up</option><option value={5}>5★ only</option></select></label>
        <label className="grid gap-1">How many<select className="tr-input" value={form.count} onChange={(e) => setForm({ ...form, count: Number(e.target.value) })}>
          {[3, 6, 9, 12].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
        <label className="grid gap-1">Style<select className="tr-input" value={form.theme} onChange={(e) => setForm({ ...form, theme: e.target.value as "light" | "dark" })}>
          <option value="light">Light</option><option value="dark">Dark</option></select></label>
        <button type="button" className="tr-button-primary" disabled={busy || !dirty} onClick={save}>Save</button>
      </div>
      {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div>
        <p className="mb-1 text-sm font-semibold">Code for your website</p>
        <textarea readOnly className="tr-input min-h-16 w-full font-mono text-xs" value={data.embed} onFocus={(e) => e.currentTarget.select()} aria-label="Widget code" />
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <button type="button" className="tr-button-ghost" onClick={() => { void navigator.clipboard?.writeText(data.embed); setNotice("Code copied. Paste it into your website."); }}><Copy size={15} aria-hidden="true" />Copy code</button>
          <span className="tr-gap-note">Paste it where the reviews should appear: Wix &ldquo;Embed HTML&rdquo;, Squarespace &ldquo;Code&rdquo; block, WordPress &ldquo;Custom HTML&rdquo; block, or ask your web designer.</span>
        </div>
      </div>
      <div>
        <p className="mb-1 text-sm font-semibold">Preview {data.shown === 0 && <span className="font-normal text-muted">— no reviews with written text match these settings yet{data.connected ? "" : ". Connect this location to Google first"}.</span>}</p>
        {data.shown > 0 && <WidgetPreview html={data.previewHtml} />}
      </div>
    </div>
  </section>;
}
