"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Copy, Mail, MessageSquare, Upload, Code2 } from "lucide-react";
import type { ReviewRequestsSnapshot, QueueResult } from "@/lib/review-requests";
import type { WidgetSnapshot } from "@/lib/review-widget";
import { parseRecipients } from "@/lib/review-requests-parse";

type Data = { requests: ReviewRequestsSnapshot; widget: WidgetSnapshot };
const endpoint = "/api/account/reviews/get-more";
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "—");
const statusLabel: Record<string, string> = { queued: "Sending soon", sending: "Sending", sent: "Sent", failed: "Not sent" };
const reasonLabel: Record<string, string> = { unsubscribed: "Unsubscribed", service_ended: "Service ended", no_review_link: "No review link", interrupted: "Interrupted" };

async function post(body: Record<string, unknown>) {
  const r = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Could not save. Please try again.");
  return d;
}

/** Get More Reviews: email customers the review link, and show reviews on the business's own website. */
export function GetMoreReviews({ businessId }: { businessId: string }) {
  const [data, setData] = useState<Data | null>(null), [error, setError] = useState("");
  const load = useCallback(async () => {
    const r = await fetch(`${endpoint}?businessId=${businessId}`, { cache: "no-store" });
    const d = await r.json();
    if (!r.ok) throw new Error(d.error);
    setData(d);
  }, [businessId]);
  useEffect(() => { load().catch((e) => setError(e instanceof Error ? e.message : "Get More Reviews is unavailable.")); }, [load]);
  if (error && !data) return <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-800">{error}</p>;
  if (!data) return <p role="status" className="text-sm text-muted">Loading…</p>;
  return <div className="space-y-4">
    <ReviewRequests businessId={businessId} data={data.requests} reload={load} />
    <ReviewWidget businessId={businessId} data={data.widget} reload={load} />
  </div>;
}

function ReviewRequests({ businessId, data, reload }: { businessId: string; data: ReviewRequestsSnapshot; reload: () => Promise<void> }) {
  const [text, setText] = useState(""), [busy, setBusy] = useState(false), [notice, setNotice] = useState(""), [error, setError] = useState("");
  const [message, setMessage] = useState(data.message), [reminder, setReminder] = useState(data.reminder), [editing, setEditing] = useState(false);
  const parsed = parseRecipients(text), left = Math.max(0, data.dailyLimit - data.sentToday);
  const smsBody = `${(data.message || data.defaultMessage).trim()} ${data.reviewUrl || ""}`.trim();

  async function upload(file: File | undefined) {
    if (!file) return;
    setError(""); setNotice("");
    try {
      const { readReviewImportFile } = await import("@/lib/review-invite-import");
      const result = await readReviewImportFile(file);
      if (result.error) throw new Error(result.error);
      const ready = result.rows.filter((r) => r.status === "ready").map((r) => (r.name ? `${r.name}, ${r.email}` : r.email));
      setText((current) => [current.trim(), ...ready].filter(Boolean).join("\n"));
      setNotice(`Added ${ready.length} customer${ready.length === 1 ? "" : "s"} from ${file.name}.${result.skipped ? ` ${result.skipped} row${result.skipped === 1 ? "" : "s"} had no valid email.` : ""}`);
    } catch (e) { setError(e instanceof Error ? e.message : "That file could not be read."); }
  }

  async function send() {
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await post({ action: "send", businessId, recipients: parsed.recipients.slice(0, data.maxPerSend) }) as QueueResult;
      const s = result.skipped, skipped = [
        s.recent && `${s.recent} already asked in the last 90 days`, s.optedOut && `${s.optedOut} unsubscribed`,
        s.duplicate && `${s.duplicate} listed twice`, s.invalid && `${s.invalid} invalid`, s.overLimit && `${s.overLimit} over today's limit`,
      ].filter(Boolean);
      const later = result.queued - result.sent;
      setNotice(`${result.queued ? `${result.queued} review request${result.queued === 1 ? "" : "s"} on the way.` : "Nothing new to send."}${later > 0 ? ` ${later} will go out in the next few minutes.` : ""}${skipped.length ? ` Skipped: ${skipped.join(", ")}.` : ""}`);
      if (result.queued) setText("");
      await reload();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not send."); } finally { setBusy(false); }
  }

  async function saveSettings() {
    setBusy(true); setError(""); setNotice("");
    try { await post({ action: "requestSettings", businessId, message, reminder }); setEditing(false); setNotice("Email message saved."); await reload(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not save."); } finally { setBusy(false); }
  }

  return <section className="tr-grow-card" aria-labelledby="review-requests-title">
    <header><h2 id="review-requests-title"><Mail size={16} aria-hidden="true" />Ask customers for a review</h2>
      <span>Last 30 days: {data.stats.sent} sent · {data.stats.opened} opened the review link</span></header>
    <div className="tr-grow-body space-y-3">
      {!data.reviewUrl ? <p className="tr-gap-note">This location has no Google review link yet. Connect it to Google in Locations first.</p> : <>
        <p className="text-sm text-muted">Enter your customers below and Tap Rater emails each one your Google review link from <strong>{data.business} via Tap Rater</strong>. Replies go to your email. If they don&apos;t open it, they get {data.reminder ? "one reminder 3 days later" : "no reminder (reminders are off)"}.</p>
        <label className="block text-sm font-semibold" htmlFor="review-request-list">Customers <span className="font-normal text-muted">(one per line: name, email)</span></label>
        <textarea id="review-request-list" className="tr-input min-h-28 w-full font-mono text-sm" value={text} onChange={(e) => setText(e.target.value)} placeholder={"Jane Smith, jane@example.com\nsam@example.com"} />
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="tr-button-primary" disabled={busy || !parsed.recipients.length || !left} onClick={send}>
            <Mail size={15} aria-hidden="true" />{parsed.recipients.length ? `Send to ${Math.min(parsed.recipients.length, data.maxPerSend)} customer${parsed.recipients.length === 1 ? "" : "s"}` : "Send review requests"}</button>
          <label className="tr-button-ghost cursor-pointer"><Upload size={15} aria-hidden="true" />Upload CSV or Excel
            <input type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} /></label>
          <a className="tr-button-ghost" href={`sms:?&body=${encodeURIComponent(smsBody)}`}><MessageSquare size={15} aria-hidden="true" />Text from my phone</a>
          <button type="button" className="tr-button-ghost" onClick={() => { void navigator.clipboard?.writeText(data.reviewUrl!); setNotice("Review link copied."); }}><Copy size={15} aria-hidden="true" />Copy review link</button>
        </div>
        <p className="tr-gap-note">
          {parsed.invalid.length ? `${parsed.invalid.length} line${parsed.invalid.length === 1 ? " has" : "s have"} no valid email and will be skipped. ` : ""}
          {parsed.recipients.length > data.maxPerSend ? `Up to ${data.maxPerSend} at a time. ` : ""}
          {left} of {data.dailyLimit} left today. Only add people who were your customers. Each customer is asked once every 90 days, and anyone can unsubscribe.
        </p>
        {editing ? <div className="space-y-2 rounded-lg border border-line p-3">
          <label className="block text-sm font-semibold" htmlFor="review-request-message">Your message</label>
          <textarea id="review-request-message" className="tr-input min-h-24 w-full text-sm" maxLength={600} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={data.defaultMessage} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={reminder} onChange={(e) => setReminder(e.target.checked)} />Send one reminder after 3 days if they haven&apos;t opened the link</label>
          <div className="flex gap-2"><button type="button" className="tr-button-primary" disabled={busy} onClick={saveSettings}>Save message</button>
            <button type="button" className="tr-button-ghost" onClick={() => { setEditing(false); setMessage(data.message); setReminder(data.reminder); }}>Cancel</button></div>
        </div> : <div className="rounded-lg bg-slate-50 p-3 text-sm">
          <p className="text-muted">Subject: How was your visit to {data.business}?</p>
          <p className="mt-1">Hi Jane,<br />{data.message || data.defaultMessage}</p>
          <p className="mt-1 font-semibold text-[#1a73e8]">★★★★★ Leave a Google review</p>
          <button type="button" className="mt-2 text-sm underline" onClick={() => setEditing(true)}>Edit message</button>
        </div>}
      </>}
      {notice && <p role="status" className="text-sm text-emerald-800">{notice}</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {data.recent.length > 0 && <div className="tr-client-table-wrap overflow-x-auto"><table className="tr-workspace-table tr-client-table w-full text-left text-sm">
        <thead><tr><th>Customer</th><th>Sent</th><th>Opened link</th><th>Reminder</th><th>Status</th></tr></thead>
        <tbody>{data.recent.map((r) => <tr key={r.id}>
          <td><strong>{r.name || r.email}</strong>{r.name && <span className="block text-xs text-muted">{r.email}</span>}</td>
          <td>{day(r.sentAt)}</td><td>{r.clickedAt ? day(r.clickedAt) : "—"}</td><td>{day(r.reminderAt)}</td>
          <td>{statusLabel[r.status] || r.status}{r.status === "failed" && r.error ? ` (${reasonLabel[r.error] || "email error"})` : ""}</td>
        </tr>)}</tbody>
      </table></div>}
    </div>
  </section>;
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
    try { await post({ action: "widget", businessId, ...form }); await reload(); setNotice(form.enabled ? "Saved. Your website shows the new settings within 10 minutes." : "Saved. The widget is off and shows nothing on your website."); }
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
