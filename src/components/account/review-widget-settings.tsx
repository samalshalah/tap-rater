"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Copy, Code2, Eye, X } from "lucide-react";
import { ModalDialog } from "@/components/ui/modal-dialog";
import type { WidgetSnapshot } from "@/lib/review-widget";
import { wireReviewCarousel } from "@/lib/review-widget-carousel";
import type { WidgetColors } from "@/lib/review-widget-colors";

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

function WidgetPreview({ html, className = "tr-grow-preview" }: { html: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = el.shadowRoot || el.attachShadow({ mode: "open" });
    root.innerHTML = html;
    wireReviewCarousel(root);
  }, [html]);
  return <div ref={ref} className={className} />;
}

const layoutName = { full: "Reviews + Write a review button", reviews: "Reviews only" } as const;
const styleName = { match: "Match my website", light: "White cards", dark: "Dark", custom: "Custom colours" } as const;
const colorFields: { key: keyof WidgetColors; label: string }[] = [
  { key: "background", label: "Background" }, { key: "card", label: "Cards" }, { key: "name", label: "Names & rating" }, { key: "date", label: "Dates" }, { key: "text", label: "Review text" },
];
/** Shows a website background behind the preview when the widget itself has none. */
const seeThrough = (form: { theme: string; colors: WidgetColors }) => form.theme === "match" || (form.theme === "custom" && form.colors.background === "transparent");

function ColorField({ label, value, disabled, allowNone, onChange }: { label: string; value: string; disabled: boolean; allowNone?: boolean; onChange: (value: string) => void }) {
  const none = value === "transparent";
  return <div className="tr-field-label grid min-w-0 gap-1"><span>{label}</span>
    <div className="tr-color-field">
      <input type="color" aria-label={label} value={none ? "#ffffff" : value} disabled={disabled || none} onChange={(e) => onChange(e.target.value)} />
      <span>{none ? "None" : value.toUpperCase()}</span>
      {allowNone && <button type="button" aria-pressed={none} disabled={disabled} onClick={() => onChange(none ? "#ffffff" : "transparent")}>No background</button>}
    </div></div>;
}
const displayName = { grid: "Grid", carousel: "Carousel" } as const;
type WidgetForm = Omit<WidgetSnapshot, "key" | "embed" | "previewHtml" | "shown" | "connected">;

/** How the widget will look with the settings on screen, before they are saved. */
function PreviewDialog({ html, form, onClose }: { html: string; form: WidgetForm; onClose: () => void }) {
  const [page, setPage] = useState<"light" | "dark">("light");
  return <ModalDialog labelledBy="widget-preview-title" onClose={onClose}>
    <div className="tr-card tr-widget-dialog">
      <header>
        <div><h2 id="widget-preview-title" data-dialog-heading tabIndex={-1}>Preview</h2>
          <p>{layoutName[form.layout]} · {form.minStars === 1 ? "All ratings" : form.minStars === 5 ? "5★ only" : `${form.minStars}★ and up`} · {form.count} reviews · {displayName[form.display]}, up to {form.perRow} per row · {styleName[form.theme]}. Not saved yet.</p></div>
        <button type="button" className="tr-widget-dialog-close" aria-label="Close preview" onClick={onClose}><X size={18} aria-hidden="true" /></button>
      </header>
      <div>
      {seeThrough(form) && <div className="tr-widget-dialog-pages" role="group" aria-label="Website background">
        <span>On a</span>
        <button type="button" aria-pressed={page === "light"} onClick={() => setPage("light")}>light website</button>
        <button type="button" aria-pressed={page === "dark"} onClick={() => setPage("dark")}>dark website</button>
      </div>}
      <div className={"tr-widget-dialog-page" + (seeThrough(form) && page === "dark" ? " is-dark" : "")}><WidgetPreview html={html} className="" /></div>
      </div>
    </div>
  </ModalDialog>;
}

function ReviewWidget({ businessId, data, reload }: { businessId: string; data: WidgetSnapshot; reload: () => Promise<void> }) {
  const [form, setForm] = useState<WidgetForm>({ enabled: data.enabled, minStars: data.minStars, count: data.count, theme: data.theme, layout: data.layout, display: data.display, perRow: data.perRow, colors: data.colors });
  const [busy, setBusy] = useState(false), [notice, setNotice] = useState(""), [error, setError] = useState("");
  const dirty = form.enabled !== data.enabled || form.minStars !== data.minStars || form.count !== data.count || form.theme !== data.theme || form.layout !== data.layout || form.display !== data.display || form.perRow !== data.perRow || JSON.stringify(form.colors) !== JSON.stringify(data.colors);
  async function save() {
    setBusy(true); setError(""); setNotice("");
    try { await post({ businessId, ...form }); await reload(); setNotice(form.enabled ? "Saved. Your website shows the new settings within 10 minutes." : "Saved. The widget is off and shows nothing on your website."); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not save."); } finally { setBusy(false); }
  }
  const [preview, setPreview] = useState<string | null>(null);
  async function showPreview() {
    setBusy(true); setError(""); setNotice("");
    try {
      const query = new URLSearchParams({ businessId, preview: "1", minStars: String(form.minStars), count: String(form.count), theme: form.theme, layout: form.layout, display: form.display, perRow: String(form.perRow), colors: JSON.stringify(form.colors) });
      const r = await fetch(`${endpoint}?${query}`, { cache: "no-store" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "The preview is unavailable.");
      if (!d.shown) throw new Error("No reviews with written text match these settings yet.");
      setPreview(d.html);
    } catch (e) { setError(e instanceof Error ? e.message : "The preview is unavailable."); } finally { setBusy(false); }
  }
  const field = "tr-field-label grid min-w-0 gap-1";
  return <section className="tr-grow-card" aria-labelledby="review-widget-title">
    <header><h2 id="review-widget-title"><Code2 size={16} aria-hidden="true" />Reviews on your website</h2>
      <span>{data.enabled ? "Showing on your website" : "Off"}</span></header>
    <div className="tr-grow-body">
      <p className="tr-grow-intro">Show your latest Google reviews on your own website, either on their own or with your overall rating and a &ldquo;Write a review&rdquo; button. &ldquo;Match my website&rdquo; has no background and uses your site&apos;s colours and font, or pick your own with &ldquo;Custom colours&rdquo;. Show them in a grid or a carousel, with up to 4 per row; phones and narrow spaces show fewer. It updates by itself as new reviews come in.</p>

      <div className="tr-grow-section">
        <button type="button" role="switch" aria-checked={form.enabled} disabled={busy} onClick={() => setForm({ ...form, enabled: !form.enabled })} className="inline-flex items-center gap-2 text-sm font-medium">
          <span className={"relative inline-block h-5 w-9 rounded-full transition-colors " + (form.enabled ? "bg-teal-600" : "bg-slate-300")}><span className={"absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all " + (form.enabled ? "left-[18px]" : "left-0.5")} /></span>
          Show on my website<span className="text-xs font-normal text-muted">{form.enabled ? "On" : "Off"}</span>
        </button>
        <div className="tr-grow-fields">
          <label className={field}>Layout<select value={form.layout} disabled={busy} onChange={(e) => setForm({ ...form, layout: e.target.value as "full" | "reviews" })}>
            <option value="full">Reviews + Write a review button</option><option value="reviews">Reviews only</option></select></label>
          <label className={field}>Display<select value={form.display} disabled={busy} onChange={(e) => setForm({ ...form, display: e.target.value as "grid" | "carousel" })}>
            <option value="grid">Grid</option><option value="carousel">Carousel</option></select></label>
          <label className={field}>Per row<select value={form.perRow} disabled={busy} onChange={(e) => setForm({ ...form, perRow: Number(e.target.value) })}>
            {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n === 1 ? "1 card" : `${n} cards`}</option>)}</select></label>
          <label className={field}>Reviews to show<select value={form.minStars} disabled={busy} onChange={(e) => setForm({ ...form, minStars: Number(e.target.value) })}>
            <option value={1}>All ratings</option><option value={3}>3★ and up</option><option value={4}>4★ and up</option><option value={5}>5★ only</option></select></label>
          <label className={field}>How many<select value={form.count} disabled={busy} onChange={(e) => setForm({ ...form, count: Number(e.target.value) })}>
            {[3, 6, 9, 12].map((n) => <option key={n} value={n}>{n} reviews</option>)}</select></label>
          <label className={field}>Style<select value={form.theme} disabled={busy} onChange={(e) => setForm({ ...form, theme: e.target.value as WidgetForm["theme"] })}>
            <option value="match">Match my website</option><option value="light">White cards</option><option value="dark">Dark</option><option value="custom">Custom colours</option></select></label>
        </div>
        {form.theme === "custom" && <div className="tr-grow-fields" role="group" aria-label="Custom colours">
          {colorFields.map(({ key, label }) => <ColorField key={key} label={label} value={form.colors[key]} disabled={busy} allowNone={key === "background"}
            onChange={(value) => setForm({ ...form, colors: { ...form.colors, [key]: value } })} />)}
        </div>}
        <div className="flex flex-wrap items-center justify-end gap-3">
          {notice && <p role="status" className="mr-auto text-xs text-emerald-800">{notice}</p>}
          {error && <p role="alert" className="mr-auto text-xs text-red-700">{error}</p>}
          <button type="button" className="tr-button-ghost" disabled={busy} onClick={showPreview}><Eye size={14} aria-hidden="true" />Preview</button>
          <button type="button" className="tr-button-primary" disabled={busy || !dirty} onClick={save}>Save</button>
        </div>
      </div>

      <div className="tr-grow-section">
        <label className="tr-field-label" htmlFor="review-widget-code">Code for your website</label>
        <textarea id="review-widget-code" readOnly rows={2} className="w-full font-mono" value={data.embed} onFocus={(e) => e.currentTarget.select()} />
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="tr-button-ghost" onClick={() => { void navigator.clipboard?.writeText(data.embed); setNotice("Code copied. Paste it into your website."); }}><Copy size={14} aria-hidden="true" />Copy code</button>
          <span className="text-xs text-muted">Paste it where the reviews should appear: Wix &ldquo;Embed HTML&rdquo;, Squarespace &ldquo;Code&rdquo; block, WordPress &ldquo;Custom HTML&rdquo; block, or send it to your web designer.</span>
        </div>
      </div>

      <div className="tr-grow-section">
        <p className="tr-field-label">Preview</p>
        {data.shown > 0 ? <WidgetPreview html={data.previewHtml} />
          : <p className="text-xs text-muted">No reviews with written text match these settings yet{data.connected ? "" : ". Connect this location to Google first"}.</p>}
      </div>
    </div>
  {preview !== null && <PreviewDialog html={preview} form={form} onClose={() => setPreview(null)} />}
  </section>;
}
