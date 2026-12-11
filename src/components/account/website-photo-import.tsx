"use client";
import { useRef, useState } from "react";
import { Check, ImagePlus } from "lucide-react";
import { preparePhoto } from "@/lib/photo-prepare";
import type { SiteImage } from "@/lib/post-brief/site-scan";

/** Google recommends at least 720 px; very wide images are usually text banners, not photos. */
const minSide = 720;
const unusable = (size?: { w: number; h: number }) => !size ? "" : Math.min(size.w, size.h) < minSide ? "Too small for Google" : Math.max(size.w, size.h) / Math.min(size.w, size.h) > 2.5 ? "Banner, not a photo" : "";
const photoLink = (businessId: string, url: string) => `/api/account/post-brief/image?businessId=${businessId}&url=${encodeURIComponent(url)}`;

/**
 * Post brief > Photos from your website: the client picks photos the scan found and confirms they may use them;
 * each is turned into a clean JPEG and saved in the location's photo library, where the AI post agent can use it.
 * Nothing is added to Google from here.
 */
export function WebsitePhotoImport({ businessId, images, imported, onImported }: { businessId: string; images: SiteImage[]; imported: string[]; onImported: () => void }) {
  const [chosen, setChosen] = useState<string[]>([]), [rights, setRights] = useState(false), [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(""), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const rightsBox = useRef<HTMLInputElement>(null);
  const [sizes, setSizes] = useState<Record<string, { w: number; h: number }>>({}), [toGoogle, setToGoogle] = useState(false);
  const inLibrary = new Set(imported);
  const available = images.filter((image) => !inLibrary.has(image.url) && !unusable(sizes[image.url]));
  const toggle = (url: string) => setChosen((current) => current.includes(url) ? current.filter((value) => value !== url) : [...current, url]);
  async function importChosen() {
    // The button stays clickable so it can say what is missing instead of silently staying grey.
    if (!chosen.length) { setNotice(""); setError("Tick the photos you want to add first."); return; }
    if (!rights) { setNotice(""); setError("Tick the box confirming the business owns these photos (or has permission) before adding them."); rightsBox.current?.focus(); return; }
    setBusy(true); setError(""); setNotice("");
    let saved = 0; const problems: string[] = [];
    for (const [index, url] of chosen.entries()) {
      setProgress(`Adding photo ${index + 1} of ${chosen.length}…`);
      try {
        const response = await fetch(photoLink(businessId, url), { cache: "no-store" });
        if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || "The website didn’t send this photo.");
        const form = new FormData(); form.set("businessId", businessId); form.set("category", "ADDITIONAL"); form.set("sourceUrl", url); form.set("confirmRights", "yes");
        form.set("photo", await preparePhoto(await response.blob(), minSide), "photo.jpg");
        const upload = await fetch("/api/account/local/google/photos", { method: "POST", body: form });
        const result = await upload.json().catch(() => ({}));
        if (!upload.ok) throw new Error(result.error || "The photo couldn’t be saved.");
        saved++;
        // Optional: queue it for the Google profile too. Google gets at most 3 new photos a week per location.
        if (toGoogle && result.id) await fetch("/api/account/local/google/photos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "addPhotoToGoogle", businessId, id: result.id }) }).catch(() => undefined);
      } catch (e) { problems.push(e instanceof Error ? e.message : "The photo couldn’t be added."); }
    }
    setProgress(""); setChosen([]); setBusy(false);
    if (saved) setNotice(`${saved} photo${saved === 1 ? "" : "s"} added to the Photos tab. The AI post agent can now use ${saved === 1 ? "it" : "them"}. ${toGoogle ? "They go to your Google profile up to 3 a week." : "Nothing was added to Google."}`);
    if (problems.length) setError(`${problems.length} photo${problems.length === 1 ? "" : "s"} couldn’t be added: ${[...new Set(problems)].join(" ")}`);
    onImported();
  }
  if (!images.length) return null;
  return <details className="text-sm">
    <summary className="cursor-pointer font-semibold">Photos from your website ({images.length}{imported.length ? `, ${imported.length} in your library` : ""})</summary>
    <p className="mt-1 text-xs text-muted">Pick photos to add to this location’s photo library. AI posts use library photos that match each post’s topic. Use only photos you own or have permission to use.</p>
    <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">{images.map((image) => {
      const done = inLibrary.has(image.url), on = chosen.includes(image.url), skip = unusable(sizes[image.url]);
      return <li key={image.url}><label className={"block overflow-hidden rounded-lg border bg-white" + (on ? " border-ink" : " border-line") + (done || skip ? " opacity-60" : " cursor-pointer")}>
        <img src={photoLink(businessId, image.url)} alt={image.alt || "Photo from the website"} loading="lazy" className="aspect-[4/3] w-full bg-[#f6f8ff] object-cover" onLoad={(e) => { const { naturalWidth: w, naturalHeight: h } = e.currentTarget; setSizes((current) => ({ ...current, [image.url]: { w, h } })); if (unusable({ w, h })) setChosen((current) => current.filter((value) => value !== image.url)); }} />
        <span className="flex items-center gap-1 px-2 py-1 text-xs">{done ? <><Check size={12} aria-hidden="true" />In library</> : skip ? <span className="text-muted">{skip}</span> : <><input type="checkbox" checked={on} disabled={busy} onChange={() => { toggle(image.url); setError(""); }} />Add</>}</span>
      </label></li>;
    })}</ul>
    {available.length > 0 && <div className="mt-3 grid gap-2">
      <label className={"flex items-start gap-2 rounded-lg border p-2 text-xs" + (chosen.length && !rights ? " border-amber-400 bg-amber-50" : " border-line")}><input ref={rightsBox} type="checkbox" className="mt-0.5" checked={rights} disabled={busy} onChange={(e) => { setRights(e.target.checked); setError(""); }} />These are the business’s own photos (or it has permission to use them), and anyone shown has agreed to appear in Google posts.</label>
      <div className="flex flex-wrap items-center gap-2"><button type="button" className="tr-button-ghost" disabled={busy} onClick={importChosen}><ImagePlus size={15} aria-hidden="true" />{chosen.length ? `Add ${chosen.length} photo${chosen.length === 1 ? "" : "s"} to the library` : "Add photos to the library"}</button>
        <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={toGoogle} disabled={busy} onChange={(e) => setToGoogle(e.target.checked)} />Also add to the Google profile (up to 3 a week)</label>
        {available.length > 1 && <button type="button" className="text-xs underline" disabled={busy} onClick={() => setChosen(chosen.length === available.length ? [] : available.map((image) => image.url))}>{chosen.length === available.length ? "Clear" : "Select all"}</button>}
        {progress && <span role="status" className="text-xs text-muted">{progress}</span>}</div>
    </div>}
    {notice && <p role="status" className="mt-2 rounded-lg bg-emerald-50 p-2 text-xs text-emerald-900">{notice}</p>}
    {error && <p role="alert" className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">{error}</p>}
  </details>;
}
