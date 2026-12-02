'use client';
import { useState } from 'react';

/** Admin: turns on Google's instant review alerts (Pub/Sub) for every connected Google account. */
export function ReviewAlertsSetup({ topicSet, tokenSet, pollMinutes }: { topicSet: boolean; tokenSet: boolean; pollMinutes: number }) {
  const [busy, setBusy] = useState(false), [message, setMessage] = useState('');
  const ready = topicSet && tokenSet;
  async function turnOn() {
    setBusy(true); setMessage('');
    try {
      const r = await fetch('/api/admin/google-business/notifications', { method: 'POST' }); const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      // Google's own error per account (e.g. PUBSUB_TOPIC_NOT_IN_CALLER_PROJECT) so a project mismatch is visible.
      const failed = ((d.results || []) as { account: string; ok: boolean; error?: string }[]).filter((r) => !r.ok);
      setMessage(`Instant alerts are on for ${d.registered} of ${d.accounts} Google account${d.accounts === 1 ? '' : 's'}.${failed.length ? ` Not saved: ${failed.map((r) => `${r.account} (${(r.error || 'failed').slice(0, 160)})`).join('; ')}.` : ' Google accepted the topic for every account.'}`);
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Could not turn on review alerts.'); } finally { setBusy(false); }
  }
  return <section className="mb-4 rounded-lg border border-line bg-white p-4" aria-labelledby="review-alerts-title">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="review-alerts-title" className="text-sm font-semibold">Instant review alerts</h2>
      <p className="mt-1 text-sm text-muted">Google tells Tap Rater the moment a review is posted or edited, so replies and drafts start within a minute. Routine checks every {pollMinutes} minutes stay on as a backup. New Google connections turn alerts on automatically; this button re-saves every connected account.</p>
      {!ready && <p className="mt-2 text-xs text-amber-900">Needs Google Cloud setup first: {[!topicSet && 'GOOGLE_PUBSUB_TOPIC', !tokenSet && 'GOOGLE_PUBSUB_PUSH_SERVICE_ACCOUNT'].filter(Boolean).join(' and ')} not set.</p>}</div>
      <button type="button" className="tr-button-primary" disabled={!ready || busy} onClick={turnOn}>{busy ? 'Turning on…' : 'Turn on for all accounts'}</button></div>
    {message && <p role="status" className="mt-3 text-sm">{message}</p>}
  </section>;
}
