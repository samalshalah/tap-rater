import { z } from "zod";
import { mobileError, mobileFailure, mobileJson, readJsonBody, requireMobileCustomer } from "@/lib/mobile-api";
import { alertSettings, expoTokenPattern, getPushDevice, noAlerts, PushUnavailableError, registerPushDevice, removePushDevice } from "@/lib/mobile-push";

const token = z.string().regex(expoTokenPattern);
const register = z
  .object({
    token,
    platform: z.enum(["ios", "android"]),
    appVersion: z.string().trim().max(40).optional(),
    alerts: alertSettings.optional()
  })
  .strict();

const unavailable = (error: unknown) => (error instanceof PushUnavailableError ? mobileError(error.message, 503, "PUSH_UNAVAILABLE") : mobileFailure(error));

/** This phone's alert settings. The push token comes in a header, not the URL. */
export async function GET(request: Request) {
  const auth = await requireMobileCustomer(request);
  if (auth.response) return auth.response;
  const pushToken = token.safeParse(request.headers.get("x-push-token"));
  if (!pushToken.success) return mobileError("This phone's notification token is missing.", 400);
  try {
    return mobileJson((await getPushDevice(auth.session.email, pushToken.data)) ?? { alerts: noAlerts, version: 0 });
  } catch (error) {
    return unavailable(error);
  }
}

/** Registers this phone, or saves its alert choices. Every alert stays off until the client turns it on. */
export async function PUT(request: Request) {
  const auth = await requireMobileCustomer(request);
  if (auth.response) return auth.response;
  const body = await readJsonBody(request, 2_000);
  if ("response" in body) return body.response;
  const parsed = register.safeParse(body.value);
  if (!parsed.success) return mobileError("Check the notification settings.", 400);
  try {
    const saved = await registerPushDevice(auth.session.email, parsed.data);
    if (!saved) return mobileError("Sign in to continue.", 401, "SIGN_IN_REQUIRED");
    return mobileJson(saved);
  } catch (error) {
    return unavailable(error);
  }
}

/** Stops all alerts to this phone. */
export async function DELETE(request: Request) {
  const auth = await requireMobileCustomer(request);
  if (auth.response) return auth.response;
  const body = await readJsonBody(request, 1_000);
  if ("response" in body) return body.response;
  const parsed = z.object({ token }).strict().safeParse(body.value);
  if (!parsed.success) return mobileError("This phone's notification token is missing.", 400);
  try {
    return mobileJson({ removed: await removePushDevice(auth.session.email, parsed.data.token) });
  } catch (error) {
    return mobileFailure(error);
  }
}
