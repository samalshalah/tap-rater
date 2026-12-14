"use client";
import { useEffect, useState } from "react";
import { Check, Pencil } from "lucide-react";
import type { WaitingReplies, WaitingReply } from "@/lib/waiting-replies";

const ghost = "tr-button-ghost min-h-9 px-3 text-xs";
const delays = [5, 20, 60, 120, 360, 1440];
const call = (body: object) => fetch("/api/account/reviews/live", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
  .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error || "That didn't work. Try again."); return data; });

/** "Waiting since Nov 20 · 22 days" for reviews older than two weeks, so stale ones stand out. */
export function waitingSince(written: string | null, now = Date.now()) {
  if (!written) return "";
  const days = Math.floor((now - Date.parse(written)) / 86_400_000);
  const date = new Date(written).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return days >= 14 ? `Waiting since ${date} · ${days} days` : `Written ${date}`;
}
const delayText = (minutes: number) => minutes >= 1440 ? "a day" : minutes >= 60 ? `${minutes / 60} hour${minutes === 60 ? "" : "s"}` : `${minutes} minutes`;
const dismissKey = (businessId: string) => `tr-reply-trust-not-now:${businessId}`;

/**
 * Read the waiting 4–5★ replies in one place, edit any of them, then post them one by one or all together.
 * Posting uses the same step as Reviews > Submit to Google, one reply at a time, so a reply that changed stops only itself.
 */
export function ReplyBatch({ businessId, onChanged, startOpen = true }: { businessId: string; onChanged?: () => void | Promise<void>; startOpen?: boolean }) {
  const [data, setData] = useState<WaitingReplies | null>(null), [open, setOpen] = useState(startOpen), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(""), [editing, setEditing] = useState(""), [text, setText] = useState(""), [hideTrust, setHideTrust] = useState(false);
  async function load() {
    const response = await fetch(`/api/account/post-agent?businessId=${businessId}&view=replies`, { cache: "no-store" }); const body = await response.json();
    if (!response.ok) throw new Error(body.error || "Replies couldn't be loaded."); if (body.available !== false) setData(body);
  }
  useEffect(() => { let active = true; try { setHideTrust(window.localStorage.getItem(dismissKey(businessId)) === "1"); } catch {} load().catch((e) => { if (active) setError(e.message); }); return () => { active = false; }; }, [businessId]);
  async function run(key: string, work: () => Promise<string>) {
    setBusy(key); setError(""); setNotice("");
    try { setNotice(await work()); } catch (e) { setError(e instanceof Error ? e.message : "That didn't work. Try again."); } finally { setBusy(""); await load().catch(() => {}); await onChanged?.(); }
  }
  const send = (reply: WaitingReply) => data?.mode === "approve" ? call({ action: "approve", id: reply.id, version: reply.version }) : call({ action: "publish", id: reply.id, version: reply.version, confirmPublicReply: true });
  const postOne = (reply: WaitingReply) => run(reply.id, async () => {
    if (data?.mode === "publish" && !window.confirm(`Post this reply to ${reply.name} publicly on Google?`)) return "";
    await send(reply); return data?.mode === "approve" ? "Approved. It stays in Tap Rater." : "Posted on Google.";
  });
  const postAll = () => run("all", async () => {
    const list = data?.replies ?? [];
    if (data?.mode === "publish" && !window.confirm(`Post these ${list.length} replies publicly on Google, each exactly as shown?`)) return "";
    let done = 0; const failed: string[] = [];
    for (const reply of list) { try { await send(reply); done += 1; } catch (e) { failed.push(`${reply.name}: ${e instanceof Error ? e.message : "not posted"}`); } }
    const verb = data?.mode === "approve" ? "Approved" : "Posted";
    if (failed.length) throw new Error(`${verb} ${done} of ${list.length}. ${failed[0]}`);
    return `${verb} ${done} ${done === 1 ? "reply" : "replies"}.`;
  });
  const save = (reply: WaitingReply) => run(reply.id, async () => { await call({ action: "save", id: reply.id, draft: text.trim(), version: reply.version }); setEditing(""); return "Saved. Post it when you're ready."; });
  const trustChoice = (turnOn: boolean) => run("trust", async () => {
    if (!data) return "";
    if (!turnOn) { try { window.localStorage.setItem(dismissKey(businessId), "1"); } catch {} setHideTrust(true); return "OK. You'll keep posting 4–5★ replies yourself."; }
    if (!window.confirm(`Post the AI's reply to new 4 and 5-star reviews automatically, about ${delayText(data.settings.delayMinutes)} after each review arrives? 1–3★ replies always wait for you.`)) return "";
    await call({ action: "settings", settings: { businessId, aiConsent: true, autoEnabled: true, four: true, five: true, style: data.settings.style, version: data.settings.version, confirmAutomaticPosting: true, lowStars: data.settings.lowStars, ...(delays.includes(data.settings.delayMinutes) ? { delayMinutes: data.settings.delayMinutes } : {}) } });
    return "Done. New 4–5★ reviews get their reply automatically. You can change this in Reviews › Reply settings.";
  });
  if (error && !data) return <p role="alert" className="mt-2 text-xs text-amber-900">{error}</p>;
  if (!data) return null;
  const lowNote = data.lowStars > 0 && <p className="mt-2 text-xs text-muted">{data.lowStars === 1 ? "1 reply to a 1–3★ review waits" : `${data.lowStars} replies to 1–3★ reviews wait`} on <a className="underline" href={`/account/reviews?location=${businessId}`}>Reviews</a>, one at a time.</p>;
  // Only 1–3★ replies waiting: say where they are instead of opening an empty list. The Reviews bar shows nothing.
  if (!data.total && !data.trust) return startOpen && lowNote ? <div className="mt-2 rounded-lg border border-line p-3">{lowNote}</div> : null;
  const verb = data.mode === "approve" ? "Approve" : "Post";
  if (!open) return <div className="tr-card mb-4 flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
    <p>{data.total === 1 ? `A reply to a 4–5★ review is ready. Read it and ${data.mode === "approve" ? "approve" : "post"} it.` : `${data.total} replies to 4–5★ reviews are ready. Read them and ${data.mode === "approve" ? "approve" : "post"} them together.`}</p>
    <button type="button" className="tr-button-primary min-h-9 px-3 text-xs" onClick={() => setOpen(true)}>Read them</button></div>;
  return <section aria-label="4–5 star replies waiting" className="mt-2 rounded-lg border border-line p-3 text-sm">
    {data.trust && !hideTrust && <div className="mb-3 flex flex-wrap items-start justify-between gap-3 rounded-lg bg-[#f6f8ff] p-3">
      <div className="min-w-0 flex-1"><p className="font-medium">You've posted {data.trust.posted} 4–5★ replies yourself in the last 60 days.</p><p className="mt-0.5 text-xs text-muted">Post the AI's reply to new 4–5★ reviews automatically, about {delayText(data.settings.delayMinutes)} after each one arrives? 1–3★ replies always wait for you.</p></div>
      <div className="flex shrink-0 gap-2"><button className="tr-button-primary min-h-9 px-3 text-xs" disabled={!!busy} onClick={() => trustChoice(true)}>Turn on</button><button className={ghost} disabled={!!busy} onClick={() => trustChoice(false)}>Not now</button></div></div>}
    {data.mode === "off" && <p className="mb-2 text-xs text-muted">Posting to Google isn't switched on for this account yet, so these replies can only be read here.</p>}
    {data.replies.length > 1 && data.mode !== "off" && <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-muted">Oldest first. Read them, edit any you want, then {data.mode === "approve" ? "approve" : "post"} them.</p>
      <button className="tr-button-primary min-h-9 px-3 text-xs" disabled={!!busy || !!editing} onClick={postAll}><Check size={14} aria-hidden="true" />{busy === "all" ? (data.mode === "approve" ? "Approving…" : "Posting…") : `${verb} all ${data.replies.length}`}</button></div>}
    {error && <p role="alert" className="mb-2 text-xs text-amber-900">{error}</p>}
    {notice && <p role="status" className="mb-2 text-xs text-emerald-800">{notice}</p>}
    <ul className="divide-y divide-line">{data.replies.map((reply) => <li key={reply.id} className="py-2">
      <p className="text-xs text-muted"><span className="text-amber-500" aria-label={`${reply.stars} stars`}>{"★".repeat(reply.stars)}</span> {reply.name} · {waitingSince(reply.written)}</p>
      {reply.comment && <p className="mt-0.5 line-clamp-3">{reply.comment}</p>}
      {editing === reply.id
        ? <div className="mt-1"><textarea aria-label={`Reply to ${reply.name}`} className="w-full rounded-lg border border-line p-2 text-sm" rows={4} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} />
            <div className="mt-1 flex gap-2"><button className="tr-button-primary min-h-9 px-3 text-xs" disabled={!!busy || !text.trim()} onClick={() => save(reply)}>Save</button><button className={ghost} disabled={!!busy} onClick={() => setEditing("")}>Cancel</button></div></div>
        : <p className="mt-1 whitespace-pre-wrap rounded-lg bg-[#f6f8ff] p-2 text-xs">{reply.draft}</p>}
      {editing !== reply.id && data.mode !== "off" && <div className="mt-1 flex gap-2"><button className="tr-button-primary min-h-9 px-3 text-xs" disabled={!!busy || !!editing} onClick={() => postOne(reply)}><Check size={14} aria-hidden="true" />{verb}</button>
        <button className={ghost} disabled={!!busy || !!editing} onClick={() => { setEditing(reply.id); setText(reply.draft); }}><Pencil size={13} aria-hidden="true" />Edit</button></div>}
    </li>)}</ul>
    {data.total > data.replies.length && <p className="mt-2 text-xs text-muted">{data.total - data.replies.length} more on <a className="underline" href={`/account/reviews?location=${businessId}`}>Reviews</a>.</p>}
    {lowNote}
  </section>;
}
