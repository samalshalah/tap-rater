import { z } from 'zod';
import { liveDb, LiveReviewError } from './google-business/live-review-core';
import { getDefaultFromEmail, sendEmail, type SendEmailInput, type EmailResult } from './email';
import { getPublicSiteUrl } from './public-site-url';
import { ensureReviewUrl, savedReviewUrl, toolLocation, type MakeClient } from './review-tools-core';
import type { ReviewActor } from './review-workspaces';
import { parseRecipients, recipientEmailSchema, type Recipient } from './review-requests-parse';

/**
 * Review requests: the business owner (or staff) enters customers' emails in their account and Tap Rater emails
 * each one a link to the business's Google review page, with one reminder 3 days later if the link was not opened.
 * Every customer is asked the same way, whatever their experience was (no "review gating").
 */

type Sql = ReturnType<typeof liveDb>;
export const MAX_PER_SEND = 100;
export const DAILY_LIMIT = 200;
/** The same customer is not asked again by the same business within this many days. */
export const REPEAT_DAYS = 90;
export const REMINDER_DAYS = 3;
const REMINDER_LAST_DAY = 10;
const MESSAGE_MAX = 600;

export const defaultRequestMessage = (business: string) =>
  `Thank you for choosing ${business}! If you have a minute, we'd really appreciate it if you shared your experience on Google. It helps other people find us.`;

const emailSchema = recipientEmailSchema;
export { parseRecipients };

const firstName = (name: string) => {
  const first = name.trim().split(/\s+/)[0] || '';
  return /^[\p{L}][\p{L}'’.-]{0,40}$/u.test(first) ? first : '';
};
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export function senderFor(business: string, env: Record<string, string | undefined> = process.env) {
  const configured = env.REVIEW_REQUEST_FROM_EMAIL || getDefaultFromEmail(env);
  const address = configured.match(/<([^>]+)>/)?.[1] || configured.trim();
  const display = business.replace(/["<>\\\r\n]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'A local business';
  return `"${display} via Tap Rater" <${address}>`;
}

/** The email a customer receives. All text is escaped; links are Tap Rater's own tracked links. */
export function composeReviewRequest(input: { business: string; address?: string | null; name: string; message: string; reviewLink: string; unsubscribeLink: string; reminder?: boolean }) {
  const e = escapeHtml, first = firstName(input.name);
  const subject = input.reminder ? `A quick reminder from ${input.business}` : `How was your visit to ${input.business}?`;
  const greeting = first ? `Hi ${first},` : 'Hi there,';
  const body = (input.message.trim() || defaultRequestMessage(input.business)).slice(0, MESSAGE_MAX);
  const paragraphs = [greeting, ...(input.reminder ? ['Just a quick reminder in case you missed our last email.'] : []), ...body.split(/\n{2,}/)]
    .map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:25px;color:#2a3540;">${e(p).replace(/\n/g, '<br>')}</p>`).join('');
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + e(subject) + '</title></head>' +
    '<body style="margin:0;padding:0;background:#f3f5f7;font-family:Arial,Helvetica,sans-serif;">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f5f7;"><tr><td align="center" style="padding:28px 12px;">' +
    '<table role="presentation" width="560" cellspacing="0" cellpadding="0" style="width:100%;max-width:560px;background:#ffffff;border:1px solid #e5e9ed;border-radius:14px;">' +
    `<tr><td style="padding:26px 28px 6px;font-size:21px;font-weight:700;color:#152333;">${e(input.business)}</td></tr>` +
    `<tr><td style="padding:16px 28px 8px;">${paragraphs}` +
    '<table role="presentation" cellspacing="0" cellpadding="0" style="margin:8px 0 18px;"><tr><td bgcolor="#1a73e8" style="border-radius:8px;">' +
    `<a href="${e(input.reviewLink)}" style="display:inline-block;padding:14px 24px;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none;">&#9733;&#9733;&#9733;&#9733;&#9733;&nbsp; Leave a Google review</a></td></tr></table>` +
    '<p style="margin:0 0 8px;font-size:14px;line-height:22px;color:#596675;">Thank you!</p></td></tr>' +
    '<tr><td style="padding:18px 28px;border-top:1px solid #e5e9ed;background:#fafbfc;font-size:12px;line-height:19px;color:#6b7580;">' +
    `You received this because you are a customer of ${e(input.business)}. Tap Rater sent it on their behalf.` +
    (input.address?.trim() ? `<br>${e(input.address.trim())}` : '') +
    `<br><a href="${e(input.unsubscribeLink)}" style="color:#6b7580;text-decoration:underline;">Unsubscribe from ${e(input.business)} review emails</a></td></tr>` +
    '</table></td></tr></table></body></html>';
  return { subject, html };
}

export const trackedLinks = (token: string, site = getPublicSiteUrl()) => ({
  review: `${site}/api/review-request/${token}`,
  unsubscribe: `${site}/review-request/${token}`,
  oneClick: `${site}/api/review-request/${token}?unsubscribe=1`,
});

// ---------- Account ----------

export type RequestRow = { id: string; name: string; email: string; status: string; error: string | null; createdAt: string; sentAt: string | null; clickedAt: string | null; reminderAt: string | null };
export type ReviewRequestsSnapshot = {
  business: string; reviewUrl: string | null; message: string; defaultMessage: string; reminder: boolean;
  sentToday: number; dailyLimit: number; maxPerSend: number;
  stats: { sent: number; opened: number; days: number };
  recent: RequestRow[];
};

const iso = (value: unknown) => (value ? new Date(value as string).toISOString() : null);

export async function reviewRequestsSnapshot(actor: ReviewActor, businessId: string, sql: Sql = liveDb(), makeClient?: MakeClient): Promise<ReviewRequestsSnapshot> {
  const location = await toolLocation(actor, businessId, sql);
  const reviewUrl = await ensureReviewUrl(location, sql, makeClient);
  const [[settings], [counts], rows] = await Promise.all([
    sql`SELECT request_message, request_reminder FROM review_tools WHERE business_id=${businessId}`,
    sql`SELECT count(*) FILTER (WHERE created_at>now()-interval '1 day')::int AS today,
        count(*) FILTER (WHERE status='sent' AND sent_at>now()-interval '30 days')::int AS sent,
        count(*) FILTER (WHERE status='sent' AND sent_at>now()-interval '30 days' AND clicked_at IS NOT NULL)::int AS opened
      FROM review_requests WHERE business_id=${businessId}`,
    sql`SELECT id, customer_name, email, status, error, created_at, sent_at, clicked_at, reminder_sent_at FROM review_requests
      WHERE business_id=${businessId} ORDER BY created_at DESC LIMIT 25`,
  ]);
  return {
    business: location.business_name, reviewUrl, message: String(settings?.request_message || ''), defaultMessage: defaultRequestMessage(location.business_name),
    reminder: settings ? settings.request_reminder !== false : true,
    sentToday: Number(counts?.today) || 0, dailyLimit: DAILY_LIMIT, maxPerSend: MAX_PER_SEND,
    stats: { sent: Number(counts?.sent) || 0, opened: Number(counts?.opened) || 0, days: 30 },
    recent: rows.map((r) => ({ id: String(r.id), name: String(r.customer_name || ''), email: String(r.email), status: String(r.status), error: (r.error as string | null) ?? null,
      createdAt: iso(r.created_at)!, sentAt: iso(r.sent_at), clickedAt: iso(r.clicked_at), reminderAt: iso(r.reminder_sent_at) })),
  };
}

export const requestSettingsSchema = z.object({ message: z.string().max(MESSAGE_MAX).transform((v) => v.trim()), reminder: z.boolean() });

export async function saveRequestSettings(actor: ReviewActor, businessId: string, input: z.infer<typeof requestSettingsSchema>, sql: Sql = liveDb()) {
  await toolLocation(actor, businessId, sql);
  await sql`INSERT INTO review_tools (business_id, request_message, request_reminder) VALUES (${businessId}, ${input.message}, ${input.reminder})
    ON CONFLICT (business_id) DO UPDATE SET request_message=excluded.request_message, request_reminder=excluded.request_reminder, updated_at=now()`;
}

export const sendSchema = z.object({ recipients: z.array(z.object({ name: z.string().max(200).default(''), email: z.string().max(320) })).min(1).max(MAX_PER_SEND) });

export type QueueResult = { queued: number; sent: number; skipped: { invalid: number; duplicate: number; optedOut: number; recent: number; overLimit: number } };

export async function queueReviewRequests(actor: ReviewActor, businessId: string, input: z.infer<typeof sendSchema>, sql: Sql = liveDb(),
  makeClient?: MakeClient, deliver: typeof deliverReviewRequests = deliverReviewRequests): Promise<QueueResult> {
  const location = await toolLocation(actor, businessId, sql);
  if (!await ensureReviewUrl(location, sql, makeClient)) throw new LiveReviewError('This location has no Google review link yet. Connect it to Google in Locations first.', 409);
  const skipped = { invalid: 0, duplicate: 0, optedOut: 0, recent: 0, overLimit: 0 };
  const seen = new Set<string>(), clean: Recipient[] = [];
  for (const r of input.recipients) {
    const email = emailSchema.safeParse(r.email);
    if (!email.success) { skipped.invalid++; continue; }
    if (seen.has(email.data)) { skipped.duplicate++; continue; }
    seen.add(email.data);
    clean.push({ name: r.name.replace(/\s+/g, ' ').trim().slice(0, 120), email: email.data });
  }
  if (!clean.length) return { queued: 0, sent: 0, skipped };
  const emails = clean.map((r) => r.email);
  const [blocked, [today], [settings]] = await Promise.all([
    sql`SELECT email, 'optout' AS why FROM review_request_optouts WHERE business_id=${businessId} AND email = ANY(${emails}::text[])
      UNION SELECT email, 'recent' FROM review_requests WHERE business_id=${businessId} AND email = ANY(${emails}::text[])
        AND status<>'failed' AND created_at>now()-${REPEAT_DAYS}*interval '1 day'`,
    sql`SELECT count(*)::int AS n FROM review_requests WHERE business_id=${businessId} AND created_at>now()-interval '1 day'`,
    sql`SELECT request_message FROM review_tools WHERE business_id=${businessId}`,
  ]);
  const optedOut = new Set(blocked.filter((b) => b.why === 'optout').map((b) => String(b.email)));
  const recent = new Set(blocked.filter((b) => b.why === 'recent').map((b) => String(b.email)));
  let room = Math.max(0, DAILY_LIMIT - (Number(today?.n) || 0));
  const toQueue: Recipient[] = [];
  for (const r of clean) {
    if (optedOut.has(r.email)) skipped.optedOut++;
    else if (recent.has(r.email)) skipped.recent++;
    else if (room <= 0) skipped.overLimit++;
    else { toQueue.push(r); room--; }
  }
  if (!toQueue.length) return { queued: 0, sent: 0, skipped };
  const createdBy = actor.kind === 'customer' ? actor.email.trim().toLowerCase() : 'admin';
  const inserted = await sql`INSERT INTO review_requests (business_id, customer_name, email, message, created_by)
    SELECT ${businessId}, x.name, x.email, ${String(settings?.request_message || '')}, ${createdBy}
    FROM jsonb_to_recordset(${JSON.stringify(toQueue)}::jsonb) AS x(name text, email text) RETURNING id`;
  // Send the first few now so a single request goes out straight away; the email worker sends the rest within minutes.
  let sent = 0;
  try { sent = (await deliver(sql, { limit: 10, businessId })).sent; } catch { /* The worker retries queued requests. */ }
  return { queued: inserted.length, sent, skipped };
}

// ---------- Delivery (email worker) ----------

type Send = (input: SendEmailInput) => Promise<EmailResult>;
type Claimed = { id: string; business_id: string; customer_name: string; email: string; token: string; message: string; business_name: string; address: string | null;
  google_place_id: string | null; google_review_url: string | null; owner_email: string; opted_out: boolean; allowed: boolean };

async function deliverOne(row: Claimed, send: Send, reminder: boolean) {
  const reviewUrl = savedReviewUrl(row);
  if (!row.allowed) return { sent: false, reason: 'service_ended' };
  if (row.opted_out) return { sent: false, reason: 'unsubscribed' };
  if (!reviewUrl) return { sent: false, reason: 'no_review_link' };
  const links = trackedLinks(row.token);
  const { subject, html } = composeReviewRequest({ business: row.business_name, address: row.address, name: row.customer_name, message: row.message,
    reviewLink: links.review, unsubscribeLink: links.unsubscribe, reminder });
  return send({
    to: row.email, from: senderFor(row.business_name), replyTo: row.owner_email, subject, html,
    headers: { 'List-Unsubscribe': `<${links.oneClick}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
    delivery: { messageType: reminder ? 'review_request_reminder' : 'review_request', audience: 'customer', entityType: 'review_request', entityId: row.id, retryable: false },
  });
}

export async function deliverReviewRequests(sql: Sql = liveDb(), { limit = 40, businessId = null as string | null, send = sendEmail as Send } = {}) {
  // A request claimed by a run that stopped part-way is not retried: better one missing email than two.
  await sql`UPDATE review_requests SET status='failed', error='interrupted' WHERE status='sending' AND claimed_at<now()-interval '15 minutes'`;
  const claimed = await sql`WITH picked AS (
      SELECT id FROM review_requests WHERE status='queued' AND (${businessId}::uuid IS NULL OR business_id=${businessId}::uuid)
      ORDER BY created_at LIMIT ${limit} FOR UPDATE SKIP LOCKED
    ), claimed AS (
      UPDATE review_requests r SET status='sending', claimed_at=now() FROM picked WHERE r.id=picked.id
      RETURNING r.id, r.business_id, r.customer_name, r.email, r.token, r.message
    ) SELECT claimed.*, b.business_name, b.address, b.google_place_id, b.google_review_url, c.email AS owner_email,
      EXISTS(SELECT 1 FROM review_request_optouts o WHERE o.business_id=claimed.business_id AND o.email=claimed.email) AS opted_out,
      marketing_location_allowed(claimed.business_id) AS allowed
    FROM claimed JOIN businesses b ON b.id=claimed.business_id JOIN customers c ON c.id=b.customer_id` as Claimed[];
  let sent = 0, failed = 0;
  for (const row of claimed) {
    const result = await deliverOne(row, send, false).catch(() => ({ sent: false, reason: 'email_send_exception' }));
    if (result.sent) { sent++; await sql`UPDATE review_requests SET status='sent', sent_at=now(), error=NULL WHERE id=${row.id}`; }
    else { failed++; await sql`UPDATE review_requests SET status='failed', error=${'reason' in result ? result.reason : 'failed'} WHERE id=${row.id}`; }
  }
  return { sent, failed };
}

/** One reminder, 3 days after the first email, only if the review link was not opened and the owner left reminders on. */
export async function deliverReviewReminders(sql: Sql = liveDb(), { limit = 40, send = sendEmail as Send } = {}) {
  const claimed = await sql`WITH picked AS (
      SELECT r.id FROM review_requests r LEFT JOIN review_tools t ON t.business_id=r.business_id
      WHERE r.status='sent' AND r.clicked_at IS NULL AND r.reminder_sent_at IS NULL AND coalesce(t.request_reminder, true)
        AND r.sent_at<now()-${REMINDER_DAYS}*interval '1 day' AND r.sent_at>now()-${REMINDER_LAST_DAY}*interval '1 day'
      ORDER BY r.sent_at LIMIT ${limit} FOR UPDATE OF r SKIP LOCKED
    ), claimed AS (
      UPDATE review_requests r SET reminder_sent_at=now() FROM picked WHERE r.id=picked.id
      RETURNING r.id, r.business_id, r.customer_name, r.email, r.token, r.message
    ) SELECT claimed.*, b.business_name, b.address, b.google_place_id, b.google_review_url, c.email AS owner_email,
      EXISTS(SELECT 1 FROM review_request_optouts o WHERE o.business_id=claimed.business_id AND o.email=claimed.email) AS opted_out,
      marketing_location_allowed(claimed.business_id) AS allowed
    FROM claimed JOIN businesses b ON b.id=claimed.business_id JOIN customers c ON c.id=b.customer_id` as Claimed[];
  let sent = 0;
  for (const row of claimed) if ((await deliverOne(row, send, true).catch(() => ({ sent: false }))).sent) sent++;
  return { reminders: sent };
}

/** Runs from the email worker every few minutes. */
export async function runReviewRequestWorker(sql: Sql = liveDb(), now = new Date()) {
  const first = await deliverReviewRequests(sql);
  const second = await deliverReviewReminders(sql);
  // Customers' emails are kept for about a year, then removed.
  if (now.getUTCHours() === 3 && now.getUTCMinutes() < 10) await sql`DELETE FROM review_requests WHERE created_at<now()-interval '400 days'`;
  return { ...first, ...second };
}

// ---------- Public links in the email ----------

const tokenSchema = z.string().regex(/^[a-f0-9]{64}$/);

/** The review button: notes the click and returns where to send the customer. */
export async function openReviewRequest(token: string, sql: Sql = liveDb()) {
  if (!tokenSchema.safeParse(token).success) return null;
  const [row] = await sql`UPDATE review_requests r SET clicked_at=coalesce(r.clicked_at, now()) FROM businesses b
    WHERE r.token=${token} AND b.id=r.business_id RETURNING b.google_place_id, b.google_review_url`;
  return row ? savedReviewUrl(row as { google_place_id: string | null; google_review_url: string | null }) : null;
}

export async function reviewRequestByToken(token: string, sql: Sql = liveDb()) {
  if (!tokenSchema.safeParse(token).success) return null;
  const [row] = await sql`SELECT b.business_name, EXISTS(SELECT 1 FROM review_request_optouts o WHERE o.business_id=r.business_id AND o.email=r.email) AS opted_out
    FROM review_requests r JOIN businesses b ON b.id=r.business_id WHERE r.token=${token}`;
  return row ? { business: String(row.business_name), optedOut: row.opted_out === true } : null;
}

export async function unsubscribeReviewRequest(token: string, sql: Sql = liveDb()) {
  if (!tokenSchema.safeParse(token).success) return false;
  const rows = await sql`INSERT INTO review_request_optouts (business_id, email) SELECT business_id, email FROM review_requests WHERE token=${token}
    ON CONFLICT DO NOTHING RETURNING email`;
  const [exists] = rows.length ? [true] : await sql`SELECT 1 FROM review_requests WHERE token=${token}`;
  return Boolean(exists);
}
