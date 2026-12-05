import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Share links for the heat map report: a read-only page anyone with the link can open, without signing in.
 * The link is signed and names the location and the day it stops working. It is also tied to the customer who
 * owns the location, so it stops working if the location moves to another account.
 */

/** Share links work for 30 days. */
export const REPORT_LINK_DAYS = 30;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function reportLinkSecret(env: Record<string, string | undefined> = process.env) {
  const secret = env.CUSTOMER_SESSION_SECRET;
  return secret && secret.length >= 16 && secret !== env.ADMIN_SESSION_SECRET ? secret : undefined;
}

const sign = (businessId: string, customerId: string, expires: number, secret: string) =>
  createHmac('sha256', secret).update(`heatmap-report:v1:${businessId}:${customerId}:${expires}`).digest('base64url');

/** A token for /heatmap-report/[token]. `now` and the result's expiry are in milliseconds. */
export function createReportToken(businessId: string, customerId: string, secret: string, now = Date.now(), days = REPORT_LINK_DAYS) {
  if (!uuid.test(businessId) || !customerId || !secret) throw new Error('Invalid report link.');
  const expires = Math.floor(now / 1000) + days * 86_400;
  return { token: `${businessId}.${expires.toString(36)}.${sign(businessId, customerId, expires, secret)}`, expiresAt: expires * 1000 };
}

/** The location a token names, before the signature is checked (the owner is needed to check it). */
export function readReportToken(token: string, now = Date.now()) {
  if (!token || token.length > 200) return null;
  const [businessId, expiresText, signature, extra] = token.split('.');
  if (extra !== undefined || !uuid.test(businessId ?? '') || !/^[0-9a-z]{1,10}$/.test(expiresText ?? '') || !/^[A-Za-z0-9_-]{43}$/.test(signature ?? '')) return null;
  const expires = parseInt(expiresText, 36);
  if (!Number.isSafeInteger(expires) || expires * 1000 <= now) return null;
  return { businessId, expires, signature, expiresAt: expires * 1000 };
}

export function validReportToken(parsed: { businessId: string; expires: number; signature: string }, customerId: string, secret: string | undefined) {
  if (!secret || !customerId) return false;
  const expected = Buffer.from(sign(parsed.businessId, customerId, parsed.expires, secret));
  const given = Buffer.from(parsed.signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
