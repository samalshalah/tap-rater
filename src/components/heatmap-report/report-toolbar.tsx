"use client";
import { useState } from "react";
import { Check, Link2, Printer } from "lucide-react";

const day = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/** Save as PDF (the browser's print dialog) and, for the owner, a share link that opens without signing in. */
export function ReportToolbar({ shareUrl, expiresAt }: { shareUrl?: string; expiresAt?: number }) {
  const [copied, setCopied] = useState(false), [failed, setFailed] = useState(false);
  async function copy() {
    if (!shareUrl) return;
    try { await navigator.clipboard.writeText(shareUrl); setCopied(true); setFailed(false); setTimeout(() => setCopied(false), 2500); }
    catch { setFailed(true); }
  }
  return <div className="hr-toolbar">
    <button type="button" className="hr-button" onClick={() => window.print()}><Printer size={15} aria-hidden="true" />Save as PDF</button>
    {shareUrl && <button type="button" className="hr-button" onClick={copy}>{copied ? <Check size={15} aria-hidden="true" /> : <Link2 size={15} aria-hidden="true" />}{copied ? "Link copied" : "Copy share link"}</button>}
    {shareUrl && expiresAt && <span className="hr-toolbar-note">Anyone with the link can view this report until {day(expiresAt)}. No sign-in needed.</span>}
    {failed && shareUrl && <input className="hr-share-input" readOnly value={shareUrl} aria-label="Share link" onFocus={(e) => e.currentTarget.select()} />}
  </div>;
}
