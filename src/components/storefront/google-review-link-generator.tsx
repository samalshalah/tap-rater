"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { searchGoogleBusinesses, type GoogleBusinessSelection } from "@/lib/google-places-client";
import { normalizeGoogleReviewLink } from "@/lib/google-review";
import styles from "./review-link-generator.module.css";

export function GoogleReviewLinkGenerator() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GoogleBusinessSelection[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [url, setUrl] = useState("");
  const [business, setBusiness] = useState("");
  const [manual, setManual] = useState("");
  const [qr, setQr] = useState("");
  const [qrError, setQrError] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const controller = useRef<AbortController | null>(null);
  const output = useRef<HTMLInputElement>(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    let active = true;
    setQr(""); setQrError(false); setCopyStatus("");
    if (url) import("qrcode").then(module => module.toDataURL(url, { width: 512, margin: 4, errorCorrectionLevel: "M" }))
      .then(data => { if (active) setQr(data); }).catch(() => { if (active) setQrError(true); });
    return () => { active = false; };
  }, [url]);
  function choose(link: string, name: string) { setUrl(link); setBusiness(name); setMessage(""); }
  async function search(event: FormEvent) {
    event.preventDefault();
    controller.current?.abort();
    const request = new AbortController(); controller.current = request;
    setLoading(true); setMessage(""); setResults([]); setUrl("");
    try {
      const response = await searchGoogleBusinesses(query, request.signal);
      if (request.signal.aborted) return;
      setResults(response.results);
      if (!response.configured || response.message) setMessage("Business search is unavailable right now. You can paste your existing Google review link below.");
      else if (!response.results.length) setMessage("No match found. Try your business name with its city or street address.");
    } catch { if (!request.signal.aborted) setMessage("Search could not finish. Try again or paste your existing review link below."); }
    finally { if (!request.signal.aborted) setLoading(false); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(url); setCopyStatus("Review link copied."); }
    catch { output.current?.focus(); output.current?.select(); setCopyStatus("Select and copy the link from the field above."); }
  }
  return <div className={styles.tool} id="generator">
    <div>
      <p className="tr-eyebrow">Free tool · No Tap Rater account required</p>
      <h2 className="text-2xl font-semibold mt-3 mb-5">Find your business on Google</h2>
      <form onSubmit={search} className={styles.search}>
        <label className="tr-field-label">Business name and city<input className="tr-input" value={query} minLength={3} maxLength={160} required placeholder="e.g. your business, city" onChange={event => {controller.current?.abort(); setLoading(false); setQuery(event.target.value); setResults([]); setMessage(""); setUrl("");}} /></label>
        <button className="tr-button-primary" disabled={loading || query.trim().length < 3}>{loading ? "Searching…" : "Find my business"}</button>
      </form>
      <p role="status" className="text-sm text-muted mt-3">{message || (loading ? "Searching Google for your business…" : "Choose the correct address before sharing your link.")}</p>
      {results.length > 0 ? <ul className={styles.results} aria-label="Business search results">{results.map(place => <li key={place.placeId}><button type="button" onClick={() => choose(place.reviewUrl, place.name)}><strong>{place.name}</strong><span>{place.formattedAddress}</span><span className="text-brand">Use this business →</span></button></li>)}</ul> : null}
      <p className="text-xs text-muted mt-3">Business search results provided by Google.</p>
      <details className={styles.manual}><summary>Already have your Google review link?</summary>
        <form onSubmit={event => {event.preventDefault(); const normalized = normalizeGoogleReviewLink(manual); if (normalized) choose(normalized, "Your business"); else {setUrl(""); setMessage("Paste the review link from your Google Business Profile, ending in /review, or a Google write-a-review link containing a Place ID.");}}}>
          <label className="tr-field-label">Google review link<input className="tr-input" type="url" maxLength={1500} required value={manual} onChange={event => setManual(event.target.value)} placeholder="https://g.page/r/…/review" /></label>
          <button className="tr-button-outline mt-3">Use this review link</button>
        </form>
        <a href="#find-your-link" className="tr-editorial-link mt-3">How to find your link</a>
      </details>
    </div>
    <div className={styles.result} aria-live="polite">
      {url ? <>
        <h3 className="text-xl font-semibold">Your Google review link</h3><p className="text-sm text-muted">{business}</p>
        <label className="tr-field-label">Ready to share<input ref={output} className="tr-input" readOnly value={url} onFocus={event=>event.target.select()} /></label>
        <div className="flex flex-wrap gap-3"><button type="button" className="tr-button-primary" onClick={copy}>Copy link</button><a className="tr-button-outline" href={url} target="_blank" rel="noopener noreferrer">Test link ↗</a></div>
        {copyStatus ? <p role="status" className="text-sm">{copyStatus}</p> : null}
        {qr ? <><img src={qr} width={220} height={220} alt="QR code for the selected Google review link" className={styles.qr} /><a href={qr} download="google-review-qr-code.png" className="tr-editorial-link">Download QR code</a></> : <p className="text-sm text-muted">{qrError ? "QR code could not be generated. You can still copy and share your link." : "Preparing your QR code…"}</p>}
        <p className="text-sm text-muted">Open the link and scan the QR code to confirm the correct business before printing or programming an NFC tag.</p>
      </> : <><span className={styles.previewIcon} aria-hidden="true">↗</span><h3 className="text-xl font-semibold">One link. Ready to share.</h3><p className="text-sm text-muted">Select your business to copy its review link and download a QR code for receipts, signs or your counter.</p></>}
    </div>
  </div>;
}
