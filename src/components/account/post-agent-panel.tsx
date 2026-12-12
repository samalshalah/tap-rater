"use client";
import { useEffect, useState, type FormEvent } from "react";
import { Settings2, X } from "lucide-react";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { approvalLabels, approvalModes, cadenceLabels, cadences, postTimeZones, timeZoneLabels } from "@/lib/post-agent/calendar";
import type { AgentSettings, PostAgent } from "@/lib/post-agent/agent";
import { Toggle } from "./review-automation-controls";
import { AiRow } from "./ai-setting-row";

const field = "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm";
const ctaLabels: Record<string, string> = { LEARN_MORE: "Learn more", BOOK: "Book", ORDER: "Order online", SHOP: "Shop", SIGN_UP: "Sign up", CALL: "Call now" };
const hourLabel = (hour: number) => `${hour % 12 || 12}:00 ${hour < 12 ? "AM" : "PM"}`;
const cadenceSentence: Record<AgentSettings["cadence"], string> = { weekly: "1 post a week", three_a_week: "3 posts a week (Mon, Wed, Fri)", every_other_day: "a post every other day", daily: "a post every day" };
const approvalSentence: Record<AgentSettings["approval"], string> = { approve: "You approve each one before it goes to Google.", auto_48h: "Each one goes to Google unless you edit or skip it within 48 hours.", auto: "They go to Google automatically." };
/** The posts row of AI settings, in plain words. */
export function postsSentence(s: AgentSettings, briefReady: boolean) {
  if (!s.enabled) return briefReady ? "Off. Turn it on and the AI writes Google posts from what it knows about you below." : "Off. Scan your website below first, in What the AI knows about you.";
  const extras = [s.holidays && "holidays", s.industryDays && "awareness days", s.shoppingDays && "shopping days"].filter(Boolean) as string[];
  return `Writes ${cadenceSentence[s.cadence]} at ${hourLabel(s.postHour)} ${timeZoneLabels[s.timeZone]}${extras.length ? `, plus ${extras.join(" and ").replace(/ and (?=.* and )/, ", ")}` : ""}. ${approvalSentence[s.approval]}`;
}

/** AI settings > Google posts: an on/off switch, what the agent does in one sentence, the schedule in a dialog. */
export function PostAgentPanel({ businessId, endpoint, onChange }: { businessId: string; endpoint: string; onChange: () => void }) {
  const [agent, setAgent] = useState<PostAgent | null>(null), [form, setForm] = useState<AgentSettings | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState(""), [confirmOff, setConfirmOff] = useState(false);
  async function call(body?: unknown) {
    const response = await fetch(body ? endpoint : `${endpoint}?businessId=${businessId}`, { cache: "no-store", ...(body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
    const data = await response.json(); if (!response.ok) throw new Error(data.error); return data;
  }
  const load = () => call().then(setAgent);
  useEffect(() => { setAgent(null); setNotice(""); setError(""); load().catch(() => setAgent(null)); }, [businessId]);
  if (!agent?.available) return null;
  const s = agent.settings;
  async function store(settings: AgentSettings) {
    if (!agent) return; setBusy(true); setError(""); setNotice("");
    try {
      const result = await call({ action: "saveAgent", businessId, version: agent.version, settings });
      setForm(null); setConfirmOff(false);
      setNotice(settings.enabled ? "Saved. New drafts show in Needs you and Posts within 15 minutes." : `Google posts are off.${result.removed ? ` ${result.removed} unapproved draft${result.removed === 1 ? " was" : "s were"} removed.` : ""}`);
      await load(); onChange();
    } catch (e) { setError(e instanceof Error ? e.message : "The settings couldn't be saved."); } finally { setBusy(false); }
  }
  const save = (event: FormEvent) => { event.preventDefault(); if (form) void store(form); };
  const openForm = () => { setError(""); setNotice(""); setForm({ ...s, enabled: true }); };
  function toggle() {
    if (!agent) return;
    if (s.enabled) { if (agent.waiting) setConfirmOff(true); else void store({ ...s, enabled: false }); return; }
    if (agent.version === 0 || !agent.briefReady) openForm(); else void store({ ...s, enabled: true });
  }
  async function planNow() {
    setBusy(true); setError(""); setNotice("");
    try { await call({ action: "planNow", businessId }); setNotice("Writing drafts. They show in Needs you and Posts within 15 minutes."); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "Drafts couldn't be requested."); } finally { setBusy(false); }
  }
  const change = <K extends keyof AgentSettings>(key: K, value: AgentSettings[K]) => setForm((current) => current ? { ...current, [key]: value } : current);
  return <AiRow title={<Toggle label="Google posts" on={s.enabled} disabled={busy} onChange={toggle} />} sentence={postsSentence(s, agent.briefReady)}
    note={<>{s.enabled && agent.waiting > 0 && <p className="mt-1 text-xs text-muted">{agent.waiting} waiting for your approval in Needs you.</p>}
      {confirmOff && <div role="alert" className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">Turning this off removes the {agent.waiting} draft{agent.waiting === 1 ? "" : "s"} waiting for approval.<button className="tr-button-ghost min-h-8 px-3 text-xs" disabled={busy} onClick={() => store({ ...s, enabled: false })}>Turn off</button><button className="tr-button-ghost min-h-8 px-3 text-xs" disabled={busy} onClick={() => setConfirmOff(false)}>Keep on</button></div>}
      {s.enabled && agent.lastError && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">{agent.lastError}</p>}
      {notice && <p role="status" className="mt-2 text-xs text-emerald-900">{notice}</p>}
      {error && !form && <p role="alert" className="mt-2 text-xs text-amber-900">{error}</p>}
    {form && <ModalDialog labelledBy="post-agent-title" onClose={() => !busy && setForm(null)}><form onSubmit={save} className="tr-listing-dialog tr-post-dialog"><header><div><h2 id="post-agent-title" data-dialog-heading tabIndex={-1}>AI post agent</h2><p>Writes Google posts for this location from what the AI knows about it.</p></div><button type="button" disabled={busy} aria-label="Close agent settings" onClick={() => setForm(null)}><X size={16} aria-hidden="true" /></button></header>
      {error && <p role="alert" className="text-red-800">{error}</p>}
      <fieldset disabled={busy} className="tr-post-fields">
        <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={form.enabled} onChange={(e) => change("enabled", e.target.checked)} />Write posts for this location</label>
        <label className="block text-sm">How often<select className={field} value={form.cadence} onChange={(e) => change("cadence", e.target.value as AgentSettings["cadence"])}>{cadences.map((value) => <option key={value} value={value}>{cadenceLabels[value]}</option>)}</select>{form.cadence === "daily" && <span className="text-xs text-muted">Daily posts can look like spam to Google and use more of the AI allowance. 3 a week is usually enough.</span>}</label>
        <fieldset className="tr-post-when text-sm"><legend className="font-medium">Before a post goes live</legend>{approvalModes.map((value) => <label key={value} className="flex items-center gap-2"><input type="radio" name="agent-approval" checked={form.approval === value} onChange={() => change("approval", value)} />{approvalLabels[value]}</label>)}</fieldset>
        <div className="grid gap-2 sm:grid-cols-2"><label className="block text-sm">Posting time<select className={field} value={form.postHour} onChange={(e) => change("postHour", Number(e.target.value))}>{Array.from({ length: 15 }, (_, i) => i + 6).map((hour) => <option key={hour} value={hour}>{hourLabel(hour)}</option>)}</select></label>
          <label className="block text-sm">Time zone<select className={field} value={form.timeZone} onChange={(e) => change("timeZone", e.target.value as AgentSettings["timeZone"])}>{postTimeZones.map((zone) => <option key={zone} value={zone}>{timeZoneLabels[zone]}</option>)}</select></label></div>
        <label className="block text-sm">Button on posts<select className={field} value={form.ctaType ?? ""} onChange={(e) => change("ctaType", (e.target.value || null) as AgentSettings["ctaType"])}><option value="">No button</option>{Object.entries(ctaLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><span className="text-xs text-muted">Links go to the matching page on your website, tagged so your analytics can count visits from Google posts.</span></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.holidays} onChange={(e) => change("holidays", e.target.checked)} />Holiday posts (US federal holidays)</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.industryDays} onChange={(e) => change("industryDays", e.target.checked)} />Awareness days for this business’s industry (e.g. Children’s Dental Health Month, National Dog Day)</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.shoppingDays} onChange={(e) => change("shoppingDays", e.target.checked)} />Shopping days (Valentine’s, Mother’s and Father’s Day, back to school, Small Business Saturday, New Year’s Eve)</label>
        <p className="text-xs text-muted">Each draft uses 1 AI unit of this location’s monthly allowance. Drafts are written up to two weeks ahead.</p>
        <div className="tr-post-actions"><button type="button" className="tr-button-ghost" onClick={() => setForm(null)}>Cancel</button><button className="tr-button-primary">{busy ? "Saving…" : "Save"}</button></div>
      </fieldset></form></ModalDialog>}</>}>
    {s.enabled && <button className="tr-button-ghost min-h-9 px-3 text-xs" disabled={busy} onClick={planNow}>Write drafts now</button>}
    <button className="tr-button-ghost min-h-9 px-3 text-xs" disabled={busy} onClick={openForm}><Settings2 size={14} aria-hidden="true" />{s.enabled ? "Change schedule" : "Set up"}</button>
  </AiRow>;
}
