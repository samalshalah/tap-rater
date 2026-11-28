"use client";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, Trash2, UploadCloud } from "lucide-react";
import { WorkspaceLoading } from "./workspace-ui";
import { photoCategories, type PhotoCategory, type ProfilePhoto } from "@/lib/google-business/profile-photo-labels";

const statusLabels: Record<ProfilePhoto["status"], string> = { saved: "Saved", queued: "Queued for Google", publishing: "Adding…", published: "On Google", failed: "Needs attention" };

/** Turns any phone or camera photo into a JPEG (max 2400 px) in the browser before upload. */
async function prepare(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error("This file isn't a photo we can read.")); img.src = url; });
    const scale = Math.min(1, 2400 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas"); canvas.width = Math.round(image.naturalWidth * scale); canvas.height = Math.round(image.naturalHeight * scale);
    const context = canvas.getContext("2d"); if (!context) throw new Error("Could not prepare this photo.");
    context.fillStyle = "#ffffff"; context.fillRect(0, 0, canvas.width, canvas.height); context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Could not prepare this photo.")), "image/jpeg", 0.88));
  } finally { URL.revokeObjectURL(url); }
}

export function GoogleProfilePhotos({ businessId, onPhotos }: { businessId: string; onPhotos?: (photos: ProfilePhoto[]) => void }) {
  const endpoint = "/api/account/local/google/photos";
  const [photos, setPhotos] = useState<ProfilePhoto[] | null>(null), [publishing, setPublishing] = useState(false), [category, setCategory] = useState<PhotoCategory>("ADDITIONAL");
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const input = useRef<HTMLInputElement>(null);
  async function load() {
    const response = await fetch(`${endpoint}?businessId=${businessId}`, { cache: "no-store" }); const data = await response.json();
    if (!response.ok) throw new Error(data.error); setPhotos(data.photos); setPublishing(Boolean(data.publishingEnabled)); onPhotos?.(data.photos);
  }
  useEffect(() => { setPhotos(null); setError(""); load().catch((e) => setError(e.message)); }, [businessId]);
  async function post(body: BodyInit, json: boolean) {
    const response = await fetch(endpoint, { method: "POST", body, ...(json ? { headers: { "Content-Type": "application/json" } } : {}) });
    const data = await response.json(); if (!response.ok) throw new Error(data.error); return data;
  }
  async function upload(file?: File) {
    if (!file) return; setBusy(true); setError(""); setNotice("");
    try {
      const form = new FormData(); form.set("businessId", businessId); form.set("category", category); form.set("photo", await prepare(file), "photo.jpg");
      await post(form, false); setNotice("Photo saved in Tap Rater. Nothing was added to Google."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "The photo could not be uploaded."); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  }
  async function act(action: "deletePhoto" | "addPhotoToGoogle", photo: ProfilePhoto) {
    if (action === "deletePhoto" && !window.confirm("Delete this photo from Tap Rater?")) return;
    setBusy(true); setError(""); setNotice("");
    try { await post(JSON.stringify({ action, businessId, id: photo.id }), true); setNotice(action === "deletePhoto" ? "Photo deleted." : "Queued. It will be added to Google within a few minutes."); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "That didn't work. Please try again."); } finally { setBusy(false); }
  }
  return <div className="space-y-3">
    <div className="tr-keyword-toolbar flex-wrap"><span>{photos ? `${photos.length} photo${photos.length === 1 ? "" : "s"}` : "Photos"}</span>
      <div className="flex flex-wrap items-center gap-2"><label className="text-xs text-muted">Category <select aria-label="Photo category" className="ml-1 rounded-lg border border-line bg-white px-2 py-1.5 text-sm text-ink" value={category} disabled={busy} onChange={(e) => setCategory(e.target.value as PhotoCategory)}>{Object.entries(photoCategories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <input ref={input} type="file" accept="image/*" className="sr-only" id={`profile-photo-${businessId}`} disabled={busy} onChange={(e) => upload(e.target.files?.[0])} />
        <label htmlFor={`profile-photo-${businessId}`} className={"tr-button-ghost cursor-pointer" + (busy ? " pointer-events-none opacity-60" : "")}><UploadCloud size={16} aria-hidden="true" />{busy ? "Uploading…" : "Upload photo"}</label></div></div>
    <p className="text-xs text-muted">{publishing ? "Upload photos, then add them to Google when you're ready." : "Adding photos to Google is off for now. Uploaded photos are saved in Tap Rater and can be used in posts."} Location and camera details are removed from every photo.</p>
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
    {error && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
    {!photos && !error && <WorkspaceLoading label="Loading photos" />}
    {photos && !photos.length && <div className="rounded-xl border border-dashed border-line p-8 text-center"><ImagePlus className="mx-auto text-muted" size={28} aria-hidden="true" /><h3 className="mt-2 font-semibold">No photos yet</h3><p className="mt-2 text-sm text-muted">Fresh photos of your storefront, team and work help customers choose you.</p></div>}
    {!!photos?.length && <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{photos.map((photo) => <li key={photo.id} className="overflow-hidden rounded-xl border border-line bg-white">
      <img src={photo.public_url} alt={`${photoCategories[photo.category]} photo`} loading="lazy" className="aspect-[4/3] w-full bg-soft object-cover" />
      <div className="space-y-2 p-3"><p className="flex flex-wrap items-center gap-2 text-xs text-muted"><span className={"tr-card-status" + (photo.status === "failed" ? " is-warning" : "")}>{statusLabels[photo.status]}</span>{photoCategories[photo.category]}</p>
        {photo.error && <p className="text-xs text-amber-900">{photo.error}</p>}
        {["saved", "failed"].includes(photo.status) && <div className="flex gap-2">{publishing && <button className="tr-button-ghost min-h-9 flex-1 px-2 text-xs" disabled={busy} onClick={() => act("addPhotoToGoogle", photo)}>Add to Google</button>}<button className="tr-button-ghost min-h-9 px-3 text-xs" disabled={busy} aria-label="Delete photo" onClick={() => act("deletePhoto", photo)}><Trash2 size={14} aria-hidden="true" /></button></div>}
      </div></li>)}</ul>}
  </div>;
}
