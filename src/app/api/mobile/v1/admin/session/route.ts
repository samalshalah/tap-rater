import { checkLoginRateLimit, recordLoginAttempt } from "@/lib/auth-rate-limit";
import { mobileError, mobileJson, readJsonBody } from "@/lib/mobile-api";
import { adminLoginConfigured, adminMobileTokenResponse, ownerPasswordMatches } from "@/lib/mobile-admin";

/** The owner signs in to the stand encoder with the website's admin login. Same attempt limit as the website. */
export async function POST(request: Request) {
  if (!adminLoginConfigured()) return mobileError("Owner sign-in is not configured.", 503);
  const body = await readJsonBody(request, 1_000);
  if ("response" in body) return body.response;
  const value = (body.value ?? {}) as { email?: unknown; password?: unknown };
  const email = typeof value.email === "string" ? value.email.trim().toLowerCase() : "";
  const password = typeof value.password === "string" ? value.password : "";
  if (!email || !password || password.length > 500) return mobileError("Enter the owner email and password.", 400);

  const rateLimit = await checkLoginRateLimit({ headers: request.headers, identifier: email, scope: "admin" });
  if (rateLimit.limited) {
    return mobileJson({ error: "Too many attempts. Wait 15 minutes and try again." }, 429, { "Retry-After": String(rateLimit.retryAfterSeconds) });
  }
  if (!ownerPasswordMatches(email, password)) {
    await recordLoginAttempt(rateLimit.context, false);
    return mobileError("That isn't the owner login.", 401);
  }
  await recordLoginAttempt(rateLimit.context, true);
  return mobileJson(adminMobileTokenResponse());
}
