"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { FormSecurity, useFormSecurity } from "./form-security";

export function BulkOrderForm() {
  const security = useFormSecurity();
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !security.token) return;
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setPending(true);
    setStatus(null);
    try {
      const response = await fetch("/api/forms/contact", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, topic: "bulk_order", turnstileToken: security.token })
      });
      const result = await response.json().catch(() => ({}));
      setStatus({ ok: response.ok, text: response.ok ? "Thanks! Your bulk order request has been received. Our team will follow up by email." : result.error || "Your request could not be sent. Please try again." });
      if (response.ok) form.reset();
    } catch {
      setStatus({ ok: false, text: "Your request could not be sent. Check your connection and try again." });
    } finally { setPending(false); security.reset(); }
  }
  return <form className="grid gap-5" onSubmit={submit}>
    <div className="grid gap-5 sm:grid-cols-2">
      <label className="tr-field-label">Your name<input name="name" className="tr-input" autoComplete="name" minLength={2} maxLength={120} required /></label>
      <label className="tr-field-label">Email<input name="email" type="email" className="tr-input" autoComplete="email" maxLength={180} required /></label>
      <label className="tr-field-label">Business name<input name="business" className="tr-input" autoComplete="organization" minLength={2} maxLength={160} required /></label>
      <label className="tr-field-label">Phone (optional)<input name="phone" type="tel" className="tr-input" autoComplete="tel" maxLength={40} /></label>
    </div>
    <label className="tr-field-label">Which product?<select name="product" className="tr-input" defaultValue="" required><option value="" disabled>Select a product</option>{["Custom NFC Stands", "Multi-Link", "Google Reviews Management", "Help me choose"].map(product => <option key={product}>{product}</option>)}</select></label>
    <div className="grid gap-5 sm:grid-cols-2">
      <label className="tr-field-label">Estimated quantity<input name="quantity" type="number" className="tr-input" inputMode="numeric" min={1} max={100000} step={1} required /><span className="text-xs font-normal text-muted">Stands, Multi-Link pages or review subscriptions.</span></label>
      <label className="tr-field-label">Number of locations<input name="locations" type="number" className="tr-input" inputMode="numeric" min={1} max={10000} step={1} defaultValue={1} required /></label>
    </div>
    <label className="tr-field-label">What do you need? (optional)<textarea name="notes" className="tr-textarea" rows={4} maxLength={1000} placeholder="Tell us about your branding, delivery locations or preferred timing." /></label>
    <p className="text-sm leading-6 text-muted">This is a request, not an order. We’ll confirm the details and pricing with you. See our <Link href="/privacy-policy" className="underline">Privacy Policy</Link>.</p>
    <FormSecurity action="contact" attempt={security.attempt} onToken={security.setToken} />
    <button type="submit" className="tr-button-primary" disabled={pending || !security.token}>{pending ? "Sending…" : "Request a bulk order"}</button>
    {status ? <p role="status" aria-live="polite" className={status.ok ? "tr-status-success" : "tr-status-error"}>{status.text}</p> : null}
  </form>;
}
