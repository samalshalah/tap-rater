import { checkLoginRateLimit, recordLoginAttempt } from "@/lib/auth-rate-limit";
import { getCustomerPasswordLoginRecord, verifyCustomerPassword } from "@/lib/customer-account";
import { mobileError, mobileJson, mobileTokenResponse, readJsonBody, requireMobileCustomer } from "@/lib/mobile-api";
import { expoTokenPattern, removePushDevice } from "@/lib/mobile-push";
import { accountLoginRequestSchema } from "@/lib/validators";

/** Phone app sign-in: the same checks and rate limit as the website, but it returns a token instead of setting a cookie. */
export async function POST(request: Request) {
  const body = await readJsonBody(request, 1_000);
  if ("response" in body) return body.response;
  const parsed = accountLoginRequestSchema.safeParse(body.value);
  if (!parsed.success) return mobileError("Please enter a valid email and password.", 400);

  const email = parsed.data.email.trim().toLowerCase();
  const rateLimit = await checkLoginRateLimit({ headers: request.headers, identifier: email, scope: "customer" });
  if (rateLimit.limited) {
    return mobileError("Too many sign-in attempts. Please wait 15 minutes and try again.", 429, "RATE_LIMITED");
  }

  const login = await getCustomerPasswordLoginRecord(email);
  if (!login.configured) return mobileError("Sign-in isn't available right now.", 503);
  if (!login.customer || !verifyCustomerPassword(parsed.data.password, login.customer.passwordHash)) {
    await recordLoginAttempt(rateLimit.context, false);
    return mobileError("Invalid email or password.", 401, "INVALID_LOGIN");
  }
  if (login.customer.accountStatus === "pending_activation") {
    return mobileError("Activate your account from the email Tap Rater sent before signing in.", 403, "ACCOUNT_NOT_ACTIVATED");
  }
  if (login.customer.accountStatus !== "active") {
    return mobileError("This account is not active. Please contact Tap Rater support.", 403, "ACCOUNT_DISABLED");
  }

  await recordLoginAttempt(rateLimit.context, true);
  return mobileJson(mobileTokenResponse(login.customer.email));
}

/**
 * Signing out on the phone. The token is stateless, so the app deletes its copy; a password reset signs
 * every phone out. If the app sends its push token, that phone stops getting this account's alerts.
 */
export async function DELETE(request: Request) {
  const auth = await requireMobileCustomer(request);
  if (auth.response) return auth.response;
  const body = (await request.json().catch(() => null)) as { pushToken?: unknown } | null;
  const pushToken = typeof body?.pushToken === "string" && expoTokenPattern.test(body.pushToken) ? body.pushToken : null;
  if (pushToken) await removePushDevice(auth.session.email, pushToken).catch(() => false);
  return mobileJson({ signedOut: true });
}
