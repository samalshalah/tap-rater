import { getCustomerPortal } from "@/lib/customer-portal";
import { activateDevice } from "@/lib/device-activation";
import { hashIpAddress } from "@/lib/device-redirect";
import { mobileError, mobileJson, readJsonBody, requestIp, requireMobileCustomer } from "@/lib/mobile-api";
import { activationFormSchema } from "@/lib/validators";

/**
 * Activates a new stand on the signed-in account, with the activation code from the card in the box.
 * The same activation as the website's /activate page (same checks and attempt limit), except the
 * account's email is used: the app can't activate a stand on someone else's account.
 */
export async function POST(request: Request) {
  const auth = await requireMobileCustomer(request);
  if (auth.response) return auth.response;
  const body = await readJsonBody(request, 4_000);
  if ("response" in body) return body.response;
  const value = body.value;
  if (!value || typeof value !== "object" || Array.isArray(value) || "email" in value) {
    return mobileError("Please check the activation details and try again.", 400);
  }

  let name = typeof (value as { name?: unknown }).name === "string" ? String((value as { name: string }).name).trim() : "";
  if (name.length < 2) {
    try {
      name = (await getCustomerPortal(auth.session.email)).customer?.name?.trim() ?? "";
    } catch {
      name = "";
    }
  }
  const parsed = activationFormSchema.safeParse({ ...value, email: auth.session.email, name: name.length >= 2 ? name : auth.session.email });
  if (!parsed.success) return mobileError("Please check the activation details and try again.", 400);

  const result = await activateDevice(parsed.data, { ipHash: hashIpAddress(requestIp(request.headers)) });
  if (!result.ok) {
    const status = result.reason === "configuration_missing" ? 503 : result.reason === "rate_limited" ? 429 : 400;
    return mobileError(result.message, status, result.reason.toUpperCase());
  }
  return mobileJson(result);
}
