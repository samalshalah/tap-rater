import { NextResponse } from "next/server";
import { googleProfileEnabled } from "@/lib/business-optimization-feature";
import { createCustomerMobileToken, customerMobileTokenTtlMs, isActiveCustomerSession, parseCustomerMobileToken, type CustomerSession } from "@/lib/customer-auth";
import { hasCustomerMarketingAccess } from "@/lib/customer-marketing-access";
import { customerFeaturePreview } from "@/lib/feature-preview";
import { GoogleBusinessError } from "@/lib/google-business/client";
import { LiveReviewError } from "@/lib/google-business/live-review-core";
import type { ReviewActor } from "@/lib/review-workspaces";

/**
 * Shared pieces of the phone app's API (/api/mobile/v1/*).
 *
 * The app signs in with a bearer token, never the website cookie. Browsers never attach a bearer token
 * on their own, so these routes don't need the website's Origin check against cross-site requests.
 * Each route calls the same lib functions as the website and passes the same feature gates.
 */

/** Bump when an app version must update before it can keep working. */
export const minimumAppVersion = "1.0.0";
export const mobileApiVersion = 1;

const noStore = { "Cache-Control": "private, no-store" };

export function mobileJson(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { ...noStore, ...headers } });
}

export function mobileError(message: string, status: number, code?: string) {
  return mobileJson(code ? { error: message, code } : { error: message }, status);
}

export function bearerToken(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer ([^\s]{10,2048})$/.exec(header.trim());
  return match?.[1];
}

/** A new token for the app. The app swaps it in for its old one; the old one keeps working until it expires. */
export function mobileTokenResponse(email: string, issuedAt = Date.now()) {
  const normalized = email.trim().toLowerCase();
  return {
    token: createCustomerMobileToken(normalized, issuedAt),
    expiresAt: new Date(issuedAt + customerMobileTokenTtlMs).toISOString(),
    email: normalized
  };
}

export type MobileAuth = { response: Response; session: null; actor: null } | { response: null; session: CustomerSession; actor: ReviewActor };

/** A signed-in client: a valid token and an account that's still active and hasn't been signed out everywhere (password reset). */
export async function requireMobileCustomer(request: Request): Promise<MobileAuth> {
  const session = parseCustomerMobileToken(bearerToken(request));
  if (!session || !(await isActiveCustomerSession(session.email, session.issuedAt))) {
    return { response: mobileError("Sign in to continue.", 401, "SIGN_IN_REQUIRED"), session: null, actor: null };
  }
  const email = session.email.trim().toLowerCase();
  return { response: null, session: { ...session, email }, actor: { kind: "customer", email } };
}

/** The Reviews package gate, the same as the website's withMarketingAccess. */
export async function reviewsGate(email: string): Promise<Response | null> {
  try {
    if (await hasCustomerMarketingAccess(email)) return null;
    return mobileError("This service is not available for this account.", 403, "REVIEWS_PACKAGE_REQUIRED");
  } catch {
    return mobileError("Package access is temporarily unavailable. Please try again.", 503);
  }
}

/** Google posts and the post agent: released, or accounts with feature preview. The same rule as the website. */
export async function postsAvailable(email: string) {
  return googleProfileEnabled || (await customerFeaturePreview(email));
}

/** A JSON body no bigger than maxLength characters, or null when it's missing, too large or not JSON. */
export async function readJsonBody(request: Request, maxLength: number): Promise<{ value: unknown } | { response: Response }> {
  const raw = await request.text();
  if (raw.length > maxLength) return { response: mobileError("Request too large.", 413) };
  try {
    return { value: JSON.parse(raw) };
  } catch {
    return { response: mobileError("Invalid request.", 400) };
  }
}

/** Known errors keep their message; anything else is logged without details and gets a generic message. */
export function mobileFailure(error: unknown, fallback = "This isn't available right now. Try again shortly.") {
  if (error instanceof LiveReviewError) return mobileError(error.message, error.status);
  if (error instanceof GoogleBusinessError) return mobileError(error.message, error.code === "not_found" ? 404 : 503);
  console.error("Mobile API request failed", { name: error instanceof Error ? error.name : typeof error });
  return mobileError(fallback, 503);
}

export function requestIp(headers: Headers) {
  const cloudflareIp = headers.get("cf-connecting-ip")?.trim();
  const forwardedFor = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return cloudflareIp || forwardedFor || headers.get("x-real-ip")?.trim() || undefined;
}
