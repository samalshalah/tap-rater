"use client";
import { useEffect, useState } from "react";
import { Check, CircleCheck } from "lucide-react";
import type { NeedsYou as Needs, WaitingPost } from "@/lib/needs-you";

type Pane = "posts" | "preview" | "improvements";
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const day = (post: WaitingPost) => post.scheduled_at ? new Date(post.scheduled_at).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "when you approve it";
const kind = (post: WaitingPost) => post.post_type === "EVENT" ? "Event post" : post.post_type === "OFFER" ? "Offer post" : post.source === "agent" ? "AI post" : "Post";

/** Google Profile: one list of what's waiting on the client, above the tabs. Each row says what it is and has one next step. */
export function NeedsYou({ businessId, profileChanges, refreshKey, postsEndpoint, onOpen, onPostsChanged }: {
  businessId: string; profileChanges: number; refreshKey: string; postsEndpoint: string; onOpen: (pane: Pane) => void; onPostsChanged: () => void;
}) {
  const [needs, setNeeds] = useState<Needs | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(""), [notice, setNotice] = useState("");
  async function load() {
    const response = await fetch(`/api/account/post-agent?businessId=${businessId}&view=needs`, { cache: "no-store" }); const data = await response.json();
    if (!response.ok) throw new Error(data.error || "This list couldn't be loaded."); if (data.available === false) return; setNeeds(data);
  }
  useEffect(() => { let active = true; load().catch((e) => { if (active) setError(e.message); }); return () => { active = false; };
  }, [businessId, refreshKey]);
  async function decide(post: WaitingPost, action: "approvePost" | "skipPost") {
    setBusy(post.id); setError(""); setNotice("");
    try {
      const response = await fetch(postsEndpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, businessId, id: post.id, ...(action === "approvePost" ? { version: post.version } : {}) }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error);
      setNotice(action === "approvePost" ? `Approved. It goes to Google ${day(post)}.` : "Skipped. Nothing will be posted that day."); onPostsChanged(); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "That didn't work. Try again."); } finally { setBusy(""); }
  }
  if (!needs && !error) return null;
  const rows: { key: string; text: string; detail?: string; action: React.ReactNode }[] = [];
  if (needs) {
    if (needs.failedPosts) rows.push({ key: "failed", text: `${plural(needs.failedPosts, "post")} couldn't go to Google.`, detail: "Open Posts to see why and try again.", action: <button className="tr-button-ghost min-h-9 px-3 text-xs" onClick={() => onOpen("posts")}>Open Posts</button> });
    if (profileChanges) rows.push({ key: "changes", text: `${plural(profileChanges, "change")} to your business info ${profileChanges === 1 ? "isn't" : "aren't"} on Google yet.`, detail: "Check them and publish when ready.", action: <button className="tr-button-ghost min-h-9 px-3 text-xs" onClick={() => onOpen("preview")}>Review and publish</button> });
    if (needs.profileFixes.length) rows.push({ key: "fixes", text: `The AI suggested ${plural(needs.profileFixes.length, "profile improvement")} for you to check.`, detail: needs.profileFixes.map((f) => f.title).join(" · "), action: <button className="tr-button-ghost min-h-9 px-3 text-xs" onClick={() => onOpen("improvements")}>Review</button> });
    if (needs.reviewDrafts) rows.push({ key: "reviews", text: `${plural(needs.reviewDrafts, "review reply", "review replies")} drafted and waiting for you.`, detail: "Nothing is sent until you approve it.", action: <a className="tr-button-ghost min-h-9 px-3 text-xs" href={`/account/reviews?location=${businessId}`}>Open Reviews</a> });
  }
  const total = (needs?.waitingPosts ?? 0) + rows.length;
  return <section aria-labelledby="needs-you-title" className="tr-card p-4 text-sm">
    <div className="flex flex-wrap items-center gap-2"><h2 id="needs-you-title" className="font-semibold">Needs you</h2>{total > 0 && <span className="rounded-full bg-amber-100 px-2 text-xs font-medium text-amber-900">{total}</span>}</div>
    {error && <p role="alert" className="mt-2 text-xs text-amber-900">{error}</p>}
    {notice && <p role="status" className="mt-2 text-xs text-emerald-800">{notice}</p>}
    {needs && total === 0 && <p className="mt-1 flex items-center gap-2 text-muted"><CircleCheck size={15} className="text-teal-600" aria-hidden="true" />All done. New drafts and anything that needs a decision will show up here.</p>}
    {needs && total > 0 && <ul className="mt-2 divide-y divide-line">
      {needs.posts.map((post) => <li key={post.id} className="flex flex-wrap items-start justify-between gap-3 py-2">
        <div className="min-w-0 flex-1"><p className="font-medium">{kind(post)} to approve · goes out {day(post)}</p><p className="mt-0.5 line-clamp-2 text-xs text-muted">{post.summary}</p>
          {post.auto_approve_at && <p className="mt-0.5 text-xs text-muted">Approved automatically {new Date(post.auto_approve_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} unless you edit or skip it.</p>}</div>
        <div className="flex shrink-0 gap-2"><button className="tr-button-primary min-h-9 px-3 text-xs" disabled={!!busy} onClick={() => decide(post, "approvePost")}><Check size={14} aria-hidden="true" />Approve</button><button className="tr-button-ghost min-h-9 px-3 text-xs" disabled={!!busy} onClick={() => onOpen("posts")}>Edit</button><button className="tr-button-ghost min-h-9 px-3 text-xs" disabled={!!busy} onClick={() => decide(post, "skipPost")}>Skip</button></div>
      </li>)}
      {needs.waitingPosts > needs.posts.length && <li className="flex items-center justify-between gap-3 py-2"><p>{plural(needs.waitingPosts - needs.posts.length, "more post")} to approve.</p><button className="tr-button-ghost min-h-9 px-3 text-xs" onClick={() => onOpen("posts")}>Open Posts</button></li>}
      {rows.map((row) => <li key={row.key} className="flex flex-wrap items-start justify-between gap-3 py-2"><div className="min-w-0 flex-1"><p className="font-medium">{row.text}</p>{row.detail && <p className="mt-0.5 text-xs text-muted">{row.detail}</p>}</div><div className="shrink-0">{row.action}</div></li>)}
    </ul>}
  </section>;
}
