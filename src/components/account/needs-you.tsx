"use client";
import { useEffect, useState } from "react";
import { Check, CircleCheck } from "lucide-react";
import { ReplyBatch } from "./reply-batch";
import type { InboxLocation, NeedsYou as Needs, SetupState, Trust, WaitingPost } from "@/lib/needs-you";

type Pane = "posts" | "preview" | "improvements" | "ai";
type Step = { key: string; title: string; detail: string; done: boolean; action?: [Pane, string] };
/** First-time setup for one location, in order. Shown until every step is done. */
export function setupSteps(s: SetupState, waitingPosts: number): Step[] {
  return [
    { key: "connect", title: "Connect Google", detail: "Done.", done: true },
    { key: "scan", title: "Scan your website", detail: "The AI learns your services, areas and photos from your own site.", done: s.scanned, action: ["ai", "Open AI settings"] },
    { key: "review", title: "Check what the AI knows", detail: "Untick anything you don't offer, add what's missing, then save.", done: s.reviewed, action: ["ai", "Open AI settings"] },
    { key: "schedule", title: "Pick your posting schedule", detail: "Turn on Google posts and choose how often.", done: s.scheduled, action: ["ai", "Open AI settings"] },
    { key: "post", title: "Approve your first post", detail: waitingPosts ? "Your first AI post is waiting below. Approve it, edit it or skip it." : "Write one in Posts, or turn on Google posts and the AI drafts one.", done: s.firstPost, action: waitingPosts ? undefined : ["posts", "Open Posts"] },
  ];
}
export function SetupChecklist({ steps, onOpen }: { steps: Step[]; onOpen: (pane: Pane) => void }) {
  const done = steps.filter((step) => step.done).length, next = steps.find((step) => !step.done);
  if (!next) return null;
  return <section aria-labelledby="setup-title" className="tr-card p-4 text-sm">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="setup-title" className="font-semibold">Get set up</h2><span className="text-xs text-muted">{done} of {steps.length} done</span></div>
    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#eef0f6]" role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done}><div className="h-full rounded-full bg-[#6035ff]" style={{ width: `${(done / steps.length) * 100}%` }} /></div>
    <ol className="mt-2">{steps.map((step, index) => <li key={step.key} className="flex flex-wrap items-start gap-3 py-1.5">
      <span aria-hidden="true" className={"mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] " + (step.done ? "bg-purple-600 text-white" : step === next ? "border-2 border-[#6035ff] font-semibold text-[#6035ff]" : "border border-line text-muted")}>{step.done ? <Check size={12} /> : index + 1}</span>
      <div className="min-w-0 flex-1"><p className={step.done ? "text-muted line-through" : step === next ? "font-medium" : "text-muted"}>{step.title}<span className="sr-only">{step.done ? " (done)" : ""}</span></p>{step === next && <p className="mt-0.5 text-xs text-muted">{step.detail}</p>}</div>
      {step === next && step.action && <button className="tr-button-primary min-h-9 px-3 text-xs" onClick={() => onOpen(step.action![0])}>{step.action[1]}</button>}
    </li>)}</ol>
  </section>;
}
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const day = (post: WaitingPost) => post.scheduled_at ? new Date(post.scheduled_at).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "when you approve it";
const kind = (post: WaitingPost) => post.post_type === "EVENT" ? "Event post" : post.post_type === "OFFER" ? "Offer post" : post.source === "agent" ? "AI post" : "Post";

type ListNeeds = Omit<Needs, "setup" | "trust">;
const ghost = "tr-button-ghost min-h-9 px-3 text-xs";
const post = (endpoint: string, body: object) => fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
  .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.error || "That didn't work. Try again."); return data; });
/** How many things one location is waiting on, as counted in its list. */
export const needsCount = (needs: ListNeeds, profileChanges = 0) =>
  needs.waitingPosts + [needs.failedPosts, profileChanges, needs.profileFixes.length, needs.reviewDrafts].filter(Boolean).length;

/** The rows for one location: posts to approve (with their photo), then everything else, each with one next step. */
export function NeedsList({ needs, businessId, profileChanges = 0, postsEndpoint, onOpen, onChanged, trust, onTrust }: {
  needs: ListNeeds; businessId: string; profileChanges?: number; postsEndpoint: string; onOpen: (pane: Pane) => void; onChanged: () => Promise<void> | void;
  trust?: Trust; onTrust?: (turnOn: boolean) => Promise<string>;
}) {
  const [error, setError] = useState(""), [busy, setBusy] = useState(""), [notice, setNotice] = useState(""), [replies, setReplies] = useState(false);
  async function run(key: string, work: () => Promise<string>) {
    setBusy(key); setError(""); setNotice("");
    try { setNotice(await work()); } catch (e) { setError(e instanceof Error ? e.message : "That didn't work. Try again."); } finally { setBusy(""); }
  }
  const decide = (p: WaitingPost, action: "approvePost" | "skipPost") => run(p.id, async () => {
    await post(postsEndpoint, { action, businessId, id: p.id, ...(action === "approvePost" ? { version: p.version } : {}) }); await onChanged();
    return action === "approvePost" ? `Approved. It goes to Google ${day(p)}.` : "Skipped. Nothing will be posted that day.";
  });
  // One at a time, so a draft that changed meanwhile stops only itself.
  const approveAll = () => run("all", async () => {
    let done = 0; const failed: string[] = [];
    for (const p of needs.posts) { try { await post(postsEndpoint, { action: "approvePost", businessId, id: p.id, version: p.version }); done += 1; } catch (e) { failed.push(e instanceof Error ? e.message : "It couldn't be approved."); } }
    await onChanged();
    if (failed.length) throw new Error(`Approved ${done} of ${needs.posts.length}. ${failed[0]}`);
    return `Approved ${plural(done, "post")}. Each one goes to Google at its time.`;
  });
  const rows: { key: string; text: string; detail?: string; action: React.ReactNode }[] = [];
  if (needs.failedPosts) rows.push({ key: "failed", text: `${plural(needs.failedPosts, "post")} couldn't go to Google.`, detail: "Open Posts to see why and try again.", action: <button className={ghost} onClick={() => onOpen("posts")}>Open Posts</button> });
  if (profileChanges) rows.push({ key: "changes", text: `${plural(profileChanges, "change")} to your business info ${profileChanges === 1 ? "isn't" : "aren't"} on Google yet.`, detail: "Check them and publish when ready.", action: <button className={ghost} onClick={() => onOpen("preview")}>Review and publish</button> });
  if (needs.profileFixes.length) rows.push({ key: "fixes", text: `The AI suggested ${plural(needs.profileFixes.length, "profile improvement")} for you to check.`, detail: needs.profileFixes.map((f) => f.title).join(" · "), action: <button className={ghost} onClick={() => onOpen("improvements")}>Review</button> });
  if (needs.reviewDrafts) rows.push({ key: "reviews", text: `${plural(needs.reviewDrafts, "review reply", "review replies")} drafted and waiting for you.`, detail: "Nothing is sent until you approve it.", action: <button className={ghost} aria-expanded={replies} onClick={() => setReplies(!replies)}>{replies ? "Hide replies" : "Read replies"}</button> });
  return <>
    {error && <p role="alert" className="mt-2 text-xs text-amber-900">{error}</p>}
    {notice && <p role="status" className="mt-2 text-xs text-emerald-800">{notice}</p>}
    {trust && onTrust && <div className="mt-2 flex flex-wrap items-start justify-between gap-3 rounded-lg bg-[#f6f8ff] p-3">
      <div className="min-w-0 flex-1"><p className="font-medium">You approved your last {trust.approvedUnchanged} AI posts without changes.</p><p className="mt-0.5 text-xs text-muted">Let new ones go out on their own unless you edit or skip them within 48 hours? You can change this any time in AI settings.</p></div>
      <div className="flex shrink-0 gap-2"><button className="tr-button-primary min-h-9 px-3 text-xs" disabled={!!busy} onClick={() => run("trust", () => onTrust(true))}>Turn on</button><button className={ghost} disabled={!!busy} onClick={() => run("trust", () => onTrust(false))}>Not now</button></div>
    </div>}
    {needs.posts.length > 1 && <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line p-2"><p className="text-xs text-muted">Read them first. Each one goes out at its own time.</p><button className="tr-button-primary min-h-9 px-3 text-xs" disabled={!!busy} onClick={approveAll}><Check size={14} aria-hidden="true" />{busy === "all" ? "Approving…" : `Approve all ${needs.posts.length}`}</button></div>}
    <ul className="mt-2 divide-y divide-line">
      {needs.posts.map((p) => <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 py-2">
        {p.photo_url && <img src={p.photo_url} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-lg border border-line object-cover" />}
        <div className="min-w-0 flex-1"><p className="font-medium">{kind(p)} to approve · goes out {day(p)}</p><p className="mt-0.5 line-clamp-2 text-xs text-muted">{p.summary}</p>
          {p.auto_approve_at && <p className="mt-0.5 text-xs text-muted">Approved automatically {new Date(p.auto_approve_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} unless you edit or skip it.</p>}</div>
        <div className="flex shrink-0 gap-2"><button className="tr-button-primary min-h-9 px-3 text-xs" disabled={!!busy} onClick={() => decide(p, "approvePost")}><Check size={14} aria-hidden="true" />Approve</button><button className={ghost} disabled={!!busy} onClick={() => onOpen("posts")}>Edit</button><button className={ghost} disabled={!!busy} onClick={() => decide(p, "skipPost")}>Skip</button></div>
      </li>)}
      {needs.waitingPosts > needs.posts.length && <li className="flex items-center justify-between gap-3 py-2"><p>{plural(needs.waitingPosts - needs.posts.length, "more post")} to approve.</p><button className={ghost} onClick={() => onOpen("posts")}>Open Posts</button></li>}
      {rows.map((row) => <li key={row.key} className="py-2"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><p className="font-medium">{row.text}</p>{row.detail && <p className="mt-0.5 text-xs text-muted">{row.detail}</p>}</div><div className="shrink-0">{row.action}</div></div>
        {row.key === "reviews" && replies && <ReplyBatch businessId={businessId} onChanged={onChanged} />}</li>)}
    </ul>
  </>;
}

const trustDismissed = (businessId: string) => { try { return window.localStorage.getItem(`tr-trust-not-now:${businessId}`) === "1"; } catch { return false; } };

/** Google Profile: one list of what's waiting on the client, above the tabs. Each row says what it is and has one next step. */
export function NeedsYou({ businessId, profileChanges, refreshKey, postsEndpoint, onOpen, onPostsChanged }: {
  businessId: string; profileChanges: number; refreshKey: string; postsEndpoint: string; onOpen: (pane: Pane) => void; onPostsChanged: () => void;
}) {
  const [needs, setNeeds] = useState<Needs | null>(null), [error, setError] = useState(""), [hideTrust, setHideTrust] = useState(false);
  async function load() {
    const response = await fetch(`/api/account/post-agent?businessId=${businessId}&view=needs`, { cache: "no-store" }); const data = await response.json();
    if (!response.ok) throw new Error(data.error || "This list couldn't be loaded."); if (data.available === false) return; setNeeds(data);
  }
  useEffect(() => { let active = true; setHideTrust(trustDismissed(businessId)); load().catch((e) => { if (active) setError(e.message); }); return () => { active = false; };
  }, [businessId, refreshKey]);
  /** Only ever on the client's click: switch this location's AI posts to "unless you act within 48 hours". */
  async function trustChoice(turnOn: boolean) {
    if (!turnOn) { try { window.localStorage.setItem(`tr-trust-not-now:${businessId}`, "1"); } catch {} setHideTrust(true); return "OK. You'll keep approving each post."; }
    const response = await fetch(`/api/account/post-agent?businessId=${businessId}`, { cache: "no-store" }); const agent = await response.json();
    if (!response.ok) throw new Error(agent.error || "AI settings couldn't be loaded.");
    await post("/api/account/post-agent", { action: "saveAgent", businessId, version: agent.version, settings: { ...agent.settings, approval: "auto_48h" } });
    await load(); return "Done. New AI posts go out unless you edit or skip them within 48 hours. Posts already waiting still need your OK.";
  }
  if (!needs && !error) return null;
  const total = needs ? needsCount(needs, profileChanges) : 0;
  return <>{needs?.setup && <SetupChecklist steps={setupSteps(needs.setup, needs.waitingPosts)} onOpen={onOpen} />}<section aria-labelledby="needs-you-title" className="tr-card p-4 text-sm">
    <div className="flex flex-wrap items-center gap-2"><h2 id="needs-you-title" className="font-semibold">Needs you</h2>{total > 0 && <span className="rounded-full bg-amber-100 px-2 text-xs font-medium text-amber-900">{total}</span>}</div>
    {error && <p role="alert" className="mt-2 text-xs text-amber-900">{error}</p>}
    {needs && total === 0 && !needs.trust && <p className="mt-1 flex items-center gap-2 text-muted"><CircleCheck size={15} className="text-purple-600" aria-hidden="true" />All done. New drafts and anything that needs a decision will show up here.</p>}
    {needs && (total > 0 || needs.trust) && <NeedsList needs={needs} businessId={businessId} profileChanges={profileChanges} postsEndpoint={postsEndpoint} onOpen={onOpen}
      onChanged={async () => { onPostsChanged(); await load(); }} trust={hideTrust ? null : needs.trust} onTrust={trustChoice} />}
  </section></>;
}

/** Overview > Needs your attention: posts and profile suggestions only (review replies have their own line there). */
export function overviewLine(locations: InboxLocation[]) {
  const sum = (pick: (l: InboxLocation) => number) => locations.reduce((n, l) => n + pick(l), 0);
  const waiting = sum((l) => l.waitingPosts), failed = sum((l) => l.failedPosts), fixes = sum((l) => l.profileFixes.length);
  const where = locations.filter((l) => l.waitingPosts || l.failedPosts || l.profileFixes.length).length;
  const parts = [waiting && `${plural(waiting, "post")} to approve`, failed && `${plural(failed, "post")} that couldn't go to Google`, fixes && plural(fixes, "profile suggestion")].filter(Boolean) as string[];
  if (!parts.length) return "";
  return `${parts.length > 1 ? parts.slice(0, -1).join(", ") + " and " + parts.at(-1) : parts[0]}${where > 1 ? ` across ${where} locations` : ""}`;
}

const tabFor: Record<Pane, string> = { posts: "posts", ai: "ai", improvements: "suggestions", preview: "info" };
/** Issues & Approvals: Needs you for every location in one list, so clients with several locations see everything in one place. */
export function NeedsInbox({ summary = false, emptyText = "" }: { summary?: boolean; emptyText?: string }) {
  const [inbox, setInbox] = useState<{ locations: InboxLocation[]; locationCount: number } | null>(null), [error, setError] = useState("");
  async function load() {
    const response = await fetch("/api/account/post-agent?view=inbox", { cache: "no-store" }); const data = await response.json();
    if (!response.ok) throw new Error(data.error || "This list couldn't be loaded."); if (data.available === false) return; setInbox(data);
  }
  useEffect(() => { let active = true; load().catch((e) => { if (active) setError(e.message); }); return () => { active = false; }; }, []);
  if (summary) {
    if (!inbox && !error) return null;
    const line = inbox ? overviewLine(inbox.locations) : "";
    return line ? <ul><li><span>{line}</span><a className="tr-button-ghost" href="/account/notifications">Open</a></li></ul> : emptyText ? <p className="tr-overview-empty">{emptyText}</p> : null;
  }
  if (!inbox && !error) return null;
  if (inbox && !inbox.locationCount) return null;
  const total = inbox?.locations.reduce((sum, l) => sum + needsCount(l), 0) ?? 0;
  return <section aria-labelledby="inbox-title" className="tr-card mb-4 p-4 text-sm">
    <div className="flex flex-wrap items-center gap-2"><h2 id="inbox-title" className="font-semibold">Needs you</h2>{total > 0 && <span className="rounded-full bg-amber-100 px-2 text-xs font-medium text-amber-900">{total}</span>}
      {inbox && <span className="text-xs text-muted">across {plural(inbox.locationCount, "location")}</span>}</div>
    {error && <p role="alert" className="mt-2 text-xs text-amber-900">{error}</p>}
    {inbox && !inbox.locations.length && <p className="mt-1 flex items-center gap-2 text-muted"><CircleCheck size={15} className="text-purple-600" aria-hidden="true" />All done. New drafts and anything that needs a decision will show up here.</p>}
    {inbox?.locations.map((l) => <section key={l.businessId} aria-label={l.name} className="mt-3 border-t border-line pt-3 first-of-type:border-t-0">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-medium">{l.name} <span className="text-xs font-normal text-muted">· {needsCount(l)}</span></h3><a className="text-xs font-medium text-[#5b3df5]" href={`/account/profile?location=${l.businessId}`}>Open Google Profile</a></div>
      <NeedsList needs={l} businessId={l.businessId} postsEndpoint="/api/account/local/google" onChanged={load}
        onOpen={(pane) => window.location.assign(`/account/profile?location=${l.businessId}&tab=${tabFor[pane]}`)} />
    </section>)}
  </section>;
}
