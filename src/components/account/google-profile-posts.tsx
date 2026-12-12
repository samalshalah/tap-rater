"use client";
import { useEffect, useState, type FormEvent } from "react";
import { CalendarClock, Check, Eye, Pencil, Plus, Sparkles, Trash2, X } from "lucide-react";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { WorkspaceLoading } from "./workspace-ui";
import { PostResultsPanel } from "./post-results";
import { GooglePostPreview, type PreviewPost } from "./google-post-preview";
import type { PostGroup, ProfilePost } from "@/lib/google-business/profile-posts";

const field = "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm";
const ctaLabels: Record<string, string> = { LEARN_MORE: "Learn more", BOOK: "Book", ORDER: "Order online", SHOP: "Shop", SIGN_UP: "Sign up", CALL: "Call now" };
const statusLabels: Record<ProfilePost["status"], string> = { draft: "Draft", review: "Waiting for approval", scheduled: "Scheduled", publishing: "Posting…", published: "Posted", failed: "Needs attention" };
type PostKind = "STANDARD" | "EVENT" | "OFFER";
type EventFields = { title: string; startsOn: string; endsOn: string; startTime: string; endTime: string; code: string; terms: string; url: string };
const noEvent: EventFields = { title: "", startsOn: "", endsOn: "", startTime: "", endTime: "", code: "", terms: "", url: "" };
type Form = { id?: string; version?: number; summary: string; ctaType: string; ctaUrl: string; photoUrl: string; when: "draft" | "schedule"; scheduledAt: string; forGroup: boolean; postType: PostKind; event: EventFields };
const empty: Form = { summary: "", ctaType: "", ctaUrl: "", photoUrl: "", when: "draft", scheduledAt: "", forGroup: true, postType: "STANDARD", event: noEvent };
const postKindLabels: Record<PostKind, string> = { STANDARD: "Update", EVENT: "Event", OFFER: "Offer" };
const shortDay = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const localInput = (iso: string) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const asPreview = (post: ProfilePost): PreviewPost => ({ summary: post.summary, photoUrl: post.photo_url, ctaType: post.cta_type, postType: post.post_type, event: post.post_event, date: post.published_at });
const time = (post: ProfilePost) => new Date(post.published_at || post.scheduled_at || post.created_at).getTime();
/** The Posts tab in three parts: what needs the client, what's booked, and what's already on Google (newest first). */
export function postSections(posts: ProfilePost[]) {
  return [
    { key: "waiting", title: "Waiting for you", empty: "Nothing waiting for you.", items: posts.filter((p) => ["review", "failed", "draft"].includes(p.status)).sort((a, b) => Number(b.status === "failed") - Number(a.status === "failed") || time(a) - time(b)) },
    { key: "scheduled", title: "Scheduled", empty: "Nothing scheduled.", items: posts.filter((p) => ["scheduled", "publishing"].includes(p.status)).sort((a, b) => time(a) - time(b)) },
    { key: "published", title: "On Google", empty: "Nothing posted yet.", items: posts.filter((p) => p.status === "published").sort((a, b) => time(b) - time(a)) },
  ];
}
const when = (post: ProfilePost) => new Date(post.published_at || post.scheduled_at || post.created_at).toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

/** Google Posts ("What's new"): write, schedule and track posts for one location. */
/** Pick the post photo by looking at it: "No photo" plus a thumbnail of each library photo. */
export function PhotoPicker({ value, choices, onChange }: { value: string; choices: { url: string; label: string }[]; onChange: (url: string) => void }) {
  const all = value && !choices.some((photo) => photo.url === value) ? [{ url: value, label: "Current photo" }, ...choices] : choices;
  const tile = (on: boolean) => "relative overflow-hidden rounded-lg border-2 bg-white " + (on ? "border-ink" : "border-transparent hover:border-line");
  return <fieldset className="text-sm"><legend>Photo (optional)</legend>
    <div role="radiogroup" aria-label="Post photo" className="mt-1 grid max-h-56 grid-cols-4 gap-2 overflow-y-auto sm:grid-cols-6">
      <button type="button" role="radio" aria-checked={!value} onClick={() => onChange("")} className={tile(!value) + " flex aspect-square items-center justify-center bg-[#f6f8ff] text-xs text-muted"}>No photo</button>
      {all.map((photo) => <button key={photo.url} type="button" role="radio" aria-checked={value === photo.url} title={photo.label} onClick={() => onChange(photo.url)} className={tile(value === photo.url) + " aspect-square"}>
        <img src={photo.url} alt={photo.label} loading="lazy" className="h-full w-full object-cover" />
        {value === photo.url && <span className="absolute right-1 top-1 rounded-full bg-ink p-0.5 text-white"><Check size={12} aria-hidden="true" /></span>}
      </button>)}
    </div>
    <span className="text-xs text-muted">{choices.length ? "Tap a photo to use it. " : ""}Add more in the Photos tab.</span>
  </fieldset>;
}

export function GoogleProfilePosts({ businessId, endpoint, photos = [], agentEndpoint, businessName = "" }: { businessId: string; endpoint: string; photos?: { url: string; label: string }[]; agentEndpoint?: string; businessName?: string }) {
  const [preview, setPreview] = useState<ProfilePost | null>(null), [allPublished, setAllPublished] = useState(false);
  const [posts, setPosts] = useState<ProfilePost[] | null>(null), [publishing, setPublishing] = useState(false), [group, setGroup] = useState<PostGroup | null>(null);
  const [form, setForm] = useState<Form | null>(null), [topic, setTopic] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  async function call(body?: unknown) {
    const response = await fetch(body ? endpoint : `${endpoint}?businessId=${businessId}&view=posts`, { cache: "no-store", ...(body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
    const data = await response.json(); if (!response.ok) throw new Error(data.error); return data;
  }
  async function load() { const data = await call(); setPosts(data.posts); setPublishing(Boolean(data.publishingEnabled)); setGroup(data.group ?? null); }
  const [ownPhotos, setOwnPhotos] = useState<{ url: string; label: string }[]>([]);
  useEffect(() => { setPosts(null); setError(""); load().catch((e) => setError(e.message)); }, [businessId]);
  // Photos uploaded in the Photos tab can be attached to a post.
  useEffect(() => { fetch(`/api/account/local/google/photos?businessId=${businessId}`, { cache: "no-store" }).then((r) => r.ok ? r.json() : { photos: [] }).then((d: { photos: { public_url: string; created_at: string; label?: string }[] }) => setOwnPhotos(d.photos.map((p, i) => ({ url: p.public_url, label: p.label || `Photo ${d.photos.length - i} · ${new Date(p.created_at).toLocaleDateString()}` })))).catch(() => setOwnPhotos([])); }, [businessId]);
  const photoChoices = photos.length ? photos : ownPhotos;
  const change = <K extends keyof Form>(key: K, value: Form[K]) => setForm((current) => current ? { ...current, [key]: value } : current);
  function edit(post: ProfilePost) {
    setError(""); setNotice(""); setTopic("");
    setForm({ id: post.id, version: post.version, summary: post.summary, ctaType: post.cta_type || "", ctaUrl: post.cta_url || "", photoUrl: post.photo_url || "", when: post.scheduled_at && (post.status === "scheduled" || post.status === "review") ? "schedule" : "draft", scheduledAt: post.scheduled_at ? localInput(post.scheduled_at) : "", forGroup: false,
      postType: post.post_type && post.post_event ? post.post_type : "STANDARD", event: { ...noEvent, ...(post.post_event ?? {}) } });
  }
  async function write() {
    if (!form) return; setBusy(true); setError("");
    try { const data = await call({ action: "writePost", businessId, topic }); change("summary", String(data.text)); }
    catch (e) { setError(e instanceof Error ? e.message : "The AI draft could not be written."); } finally { setBusy(false); }
  }
  async function save(event: FormEvent) {
    event.preventDefault(); if (!form) return; setBusy(true); setError("");
    // A grouped location posts for the whole group unless "This location only" is chosen. Each location gets its own copy.
    const alsoTo = !form.id && form.forGroup && group ? group.locations.filter((location) => location.connected).map((location) => location.id) : [];
    try {
      await call({ action: "savePost", businessId, ...(form.id ? { id: form.id, version: form.version } : {}), summary: form.summary, ctaType: form.postType === "OFFER" ? null : form.ctaType || null, ctaUrl: form.postType !== "OFFER" && form.ctaType && form.ctaType !== "CALL" ? form.ctaUrl || null : null,
        postType: form.postType, event: form.postType === "STANDARD" ? null : { ...form.event, ...(form.postType === "EVENT" ? { code: "", terms: "", url: "" } : { startTime: "", endTime: "" }) }, photoUrl: form.photoUrl || null, scheduledAt: form.when === "schedule" && form.scheduledAt ? new Date(form.scheduledAt).toISOString() : null, ...(alsoTo.length ? { alsoTo } : {}) });
      const count = alsoTo.length ? ` for ${alsoTo.length + 1} locations in ${group?.name}` : "";
      setForm(null); setNotice(form.when === "schedule" ? (publishing ? `Post scheduled${count}. It will be posted on Google at that time.` : `Post scheduled${count}. Posting to Google is off while this tool is paused.`) : `Draft saved${count}. Nothing was posted.`); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "The post could not be saved."); } finally { setBusy(false); }
  }
  async function decide(post: ProfilePost, action: "approvePost" | "skipPost") {
    setBusy(true); setError(""); setNotice("");
    try {
      await call({ action, businessId, id: post.id, ...(action === "approvePost" ? { version: post.version } : {}) });
      setNotice(action === "approvePost" ? (publishing ? `Approved. It will be posted on Google ${when(post)}.` : "Approved. Posting to Google is off while this tool is paused.") : "Skipped. The agent won’t post on that day.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "The draft couldn’t be updated."); } finally { setBusy(false); }
  }
  async function remove(post: ProfilePost) {
    if (!window.confirm("Delete this post from Tap Rater? It hasn't been posted on Google.")) return;
    setBusy(true); setError("");
    try { await call({ action: "deletePost", businessId, id: post.id }); setNotice("Post deleted."); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "The post could not be deleted."); } finally { setBusy(false); }
  }
  const card = (post: ProfilePost) => <article key={post.id} className="rounded-xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0 flex-1"><p className="line-clamp-3 whitespace-pre-line text-sm text-ink">{post.summary}</p>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted"><span className={"tr-card-status" + (post.status === "failed" ? " is-warning" : "")}>{statusLabels[post.status]}</span>{post.source === "agent" && <span className="inline-flex items-center gap-1"><Sparkles size={12} aria-hidden="true" />AI draft</span>}{post.post_event && post.post_type && post.post_type !== "STANDARD" && <span>{postKindLabels[post.post_type]} · {shortDay(post.post_event.startsOn)}{post.post_event.endsOn && post.post_event.endsOn !== post.post_event.startsOn ? `–${shortDay(post.post_event.endsOn)}` : ""}{post.post_event.code ? ` · Code ${post.post_event.code}` : ""}</span>}<CalendarClock size={13} aria-hidden="true" />{when(post)}{post.cta_type && <span>· Button: {ctaLabels[post.cta_type]}</span>}{post.photo_url && <span>· With photo</span>}{post.agent_kind === "holiday" && (post.status === "review" || post.status === "scheduled") && <span>· Different hours that day? Set special hours in Business info so Google shows them.</span>}</p>
        {post.status === "review" && post.auto_approve_at && <p className="mt-1 text-xs text-muted">Approved automatically {new Date(post.auto_approve_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} unless you edit or skip it.</p>}
        {post.error && <p className="mt-1 text-xs text-amber-900">{post.error}</p>}</div>
        {post.status === "review" && <div className="flex shrink-0 gap-2"><button className="tr-button-primary min-h-9 px-3 text-xs" disabled={busy} onClick={() => decide(post, "approvePost")}><Check size={14} aria-hidden="true" />Approve</button><button className="tr-button-ghost min-h-9 px-3 text-xs" disabled={busy} onClick={() => edit(post)}><Pencil size={14} aria-hidden="true" />Edit</button><button className="tr-button-ghost min-h-9 px-3 text-xs" disabled={busy} onClick={() => decide(post, "skipPost")}>Skip</button>{previewButton(post)}</div>}
        {!["draft", "scheduled", "failed", "review"].includes(post.status) && <div className="flex shrink-0 gap-2">{previewButton(post)}</div>}
        {["draft", "scheduled", "failed"].includes(post.status) && <div className="flex shrink-0 gap-2">{previewButton(post)}<button className="tr-button-ghost min-h-9 px-3 text-xs" disabled={busy} onClick={() => edit(post)}><Pencil size={14} aria-hidden="true" />Edit</button><button className="tr-button-ghost min-h-9 px-3 text-xs" disabled={busy} aria-label="Delete post" onClick={() => remove(post)}><Trash2 size={14} aria-hidden="true" /></button></div>}
      </div></article>;
  const previewButton = (post: ProfilePost) => <button className="tr-button-ghost min-h-9 px-3 text-xs" aria-label="Preview on Google" title="Preview on Google" onClick={() => setPreview(post)}><Eye size={14} aria-hidden="true" /></button>;
  return <div className="space-y-3">
    {agentEndpoint && <PostResultsPanel businessId={businessId} endpoint={agentEndpoint} />}
    <div className="tr-keyword-toolbar"><span>{posts ? `${posts.length} post${posts.length === 1 ? "" : "s"}` : "Posts"}</span><button className="tr-button-ghost" disabled={busy || !posts} onClick={() => { setError(""); setNotice(""); setTopic(""); setForm({ ...empty }); }}><Plus size={16} />New post</button></div>
    {!publishing && posts && <p className="text-xs text-muted">Posting to Google is off for now. You can write and schedule posts; nothing goes live until posting is switched on.</p>}
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
    {error && !form && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
    {!posts && !error && <WorkspaceLoading label="Loading posts" />}
    {posts && !posts.length && <div className="rounded-xl border border-dashed border-line p-8 text-center"><h3 className="font-semibold">No posts yet</h3><p className="mt-2 text-sm text-muted">Share news, offers or events on your Google profile. Write one yourself or let AI draft it from your profile.</p></div>}
    {posts && posts.length > 0 && postSections(posts).map((section) => {
      const items = section.key === "published" && !allPublished ? section.items.slice(0, 5) : section.items;
      if (!section.items.length && section.key !== "waiting") return null;
      return <section key={section.key} aria-labelledby={`posts-${section.key}`} className="space-y-2">
        <h3 id={`posts-${section.key}`} className="flex items-center gap-2 text-sm font-semibold">{section.title}{section.items.length > 0 && <span className="text-xs font-normal text-muted">{section.items.length}</span>}</h3>
        {!section.items.length && <p className="text-xs text-muted">{section.empty}</p>}
        {items.map(card)}
        {section.key === "published" && section.items.length > 5 && <button className="tr-button-ghost min-h-9 px-3 text-xs" onClick={() => setAllPublished(!allPublished)}>{allPublished ? "Show fewer" : `Show all ${section.items.length}`}</button>}
      </section>;
    })}
    {preview && <ModalDialog labelledBy="post-preview-title" onClose={() => setPreview(null)}><section className="tr-listing-dialog space-y-3"><header className="flex items-start justify-between gap-3"><h2 id="post-preview-title" data-dialog-heading tabIndex={-1}>Preview on Google</h2><button type="button" aria-label="Close preview" onClick={() => setPreview(null)}><X size={16} aria-hidden="true" /></button></header><GooglePostPreview businessName={businessName} post={asPreview(preview)} /></section></ModalDialog>}
    {form && <ModalDialog labelledBy="profile-post-title" onClose={() => !busy && setForm(null)}><form onSubmit={save} className="tr-listing-dialog tr-post-dialog"><header><div><h2 id="profile-post-title" data-dialog-heading tabIndex={-1}>{form.id ? "Edit post" : "New Google post"}</h2><p>Shows in the Updates section of your Google profile.</p></div><button type="button" disabled={busy} aria-label="Close post editor" onClick={() => setForm(null)}><X size={16} aria-hidden="true" /></button></header>
      {error && <p role="alert" className="text-red-800">{error}</p>}
      <fieldset disabled={busy} className="tr-post-fields">
        <details className="rounded-lg border border-line bg-[#f6f8ff] p-3 text-sm"><summary className="flex cursor-pointer items-center gap-2 font-semibold"><Sparkles size={15} aria-hidden="true" />Write with AI</summary><label className="mt-2 block text-sm">What is the post about?<input className={field} maxLength={300} value={topic} placeholder="e.g. New fall menu, holiday hours, free inspection week" onChange={(e) => setTopic(e.target.value)} /></label><button type="button" className="tr-button-ghost mt-2" disabled={topic.trim().length < 3} onClick={write}>{busy ? "Writing…" : "Write the post"}</button><p className="mt-1 text-xs text-muted">Uses only your Google profile details. Review it before saving.</p></details>
        <label className="block text-sm">Post text<textarea required maxLength={1500} rows={7} className={field} value={form.summary} onChange={(e) => change("summary", e.target.value)} /><span className="text-xs text-muted">{form.summary.length.toLocaleString()}/1,500</span></label>
        <fieldset className="tr-post-when text-sm"><legend className="font-medium">Type</legend>{(Object.keys(postKindLabels) as PostKind[]).map((kind) => <label key={kind} className="flex items-center gap-2"><input type="radio" name="post-kind" checked={form.postType === kind} onChange={() => change("postType", kind)} />{postKindLabels[kind]}</label>)}</fieldset>
        {form.postType !== "STANDARD" && <div className="grid gap-2 rounded-lg border border-line p-2 sm:grid-cols-2">
          <label className="block text-sm sm:col-span-2">{form.postType === "EVENT" ? "Event title" : "Offer title"}<input required maxLength={58} className={field} value={form.event.title} placeholder={form.postType === "EVENT" ? "e.g. Puppy open house" : "e.g. 20% off first groom"} onChange={(e) => change("event", { ...form.event, title: e.target.value })} /></label>
          <label className="block text-sm">Starts<input required type="date" className={field} value={form.event.startsOn} onChange={(e) => change("event", { ...form.event, startsOn: e.target.value })} /></label>
          <label className="block text-sm">Ends<input type="date" className={field} value={form.event.endsOn} onChange={(e) => change("event", { ...form.event, endsOn: e.target.value })} /></label>
          {form.postType === "EVENT" ? <>
            <label className="block text-sm">Start time (optional)<input type="time" className={field} value={form.event.startTime} onChange={(e) => change("event", { ...form.event, startTime: e.target.value })} /></label>
            <label className="block text-sm">End time (optional)<input type="time" className={field} value={form.event.endTime} onChange={(e) => change("event", { ...form.event, endTime: e.target.value })} /></label>
          </> : <>
            <label className="block text-sm">Coupon code (optional)<input maxLength={40} className={field} value={form.event.code} onChange={(e) => change("event", { ...form.event, code: e.target.value })} /></label>
            <label className="block text-sm">Link to redeem (optional)<input type="url" pattern="https://.*" className={field} value={form.event.url} placeholder="https://" onChange={(e) => change("event", { ...form.event, url: e.target.value })} /></label>
            <label className="block text-sm sm:col-span-2">Terms (optional)<input maxLength={1000} className={field} value={form.event.terms} placeholder="e.g. New customers only. One per visit." onChange={(e) => change("event", { ...form.event, terms: e.target.value })} /></label>
          </>}
        </div>}
        {form.postType !== "OFFER" && <label className="block text-sm">Button<select className={field} value={form.ctaType} onChange={(e) => change("ctaType", e.target.value)}><option value="">No button</option>{Object.entries(ctaLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>}
        {form.postType !== "OFFER" && form.ctaType && form.ctaType !== "CALL" && <label className="block text-sm">Button link<input required type="url" pattern="https://.*" className={field} value={form.ctaUrl} placeholder="https://" onChange={(e) => change("ctaUrl", e.target.value)} /></label>}
        <PhotoPicker value={form.photoUrl} choices={photoChoices} onChange={(url) => change("photoUrl", url)} />
        {!form.id && group && <fieldset className="tr-post-when text-sm"><legend className="font-medium">Post to</legend>
          <label className="flex items-center gap-2"><input type="radio" name="post-for" checked={form.forGroup} onChange={() => change("forGroup", true)} />All locations in {group.name} ({group.locations.filter((location) => location.connected).length + 1})</label>
          <label className="flex items-center gap-2"><input type="radio" name="post-for" checked={!form.forGroup} onChange={() => change("forGroup", false)} />This location only</label>
          {form.forGroup && group.locations.filter((location) => !location.connected).length > 0 && <span className="text-xs text-muted">Skipped, not connected to Google: {group.locations.filter((location) => !location.connected).map((location) => location.name).join(", ")}</span>}
          {form.forGroup && <span className="text-xs text-muted">Each location gets its own copy on its Google profile, which you can edit there afterwards.</span>}
        </fieldset>}
        <div className="tr-post-when text-sm"><span className="font-medium">When</span><label className="flex items-center gap-2"><input type="radio" name="post-when" checked={form.when === "draft"} onChange={() => change("when", "draft")} />Save as draft</label><label className="flex items-center gap-2"><input type="radio" name="post-when" checked={form.when === "schedule"} onChange={() => change("when", "schedule")} />Schedule</label>{form.when === "schedule" && <input required type="datetime-local" className={field} value={form.scheduledAt} onChange={(e) => change("scheduledAt", e.target.value)} />}</div>
        <details className="rounded-lg border border-line p-3 text-sm"><summary className="flex cursor-pointer items-center gap-2 font-semibold"><Eye size={15} aria-hidden="true" />Preview on Google</summary><div className="mt-2"><GooglePostPreview businessName={businessName} post={{ summary: form.summary, photoUrl: form.photoUrl, ctaType: form.postType === "OFFER" ? null : form.ctaType, postType: form.postType, event: form.event, date: null }} /></div></details>
        <div className="tr-post-actions"><button type="button" className="tr-button-ghost" onClick={() => setForm(null)}>Cancel</button><button className="tr-button-primary" disabled={!form.summary.trim()}>{busy ? "Saving…" : form.when === "schedule" ? "Schedule post" : "Save draft"}</button></div>
      </fieldset></form></ModalDialog>}
  </div>;
}
