import { z } from "zod";
import { DeletionRequestUnavailableError, requestAccountDeletion } from "@/lib/account-deletion";
import { getCustomerPortal } from "@/lib/customer-portal";
import { mobileError, mobileFailure, mobileJson, readJsonBody, requireMobileCustomer } from "@/lib/mobile-api";

const input = z.object({ reason: z.string().trim().max(1000).optional() }).strict();

/**
 * "Delete my account" in the app. Sends a deletion request for the signed-in account to support;
 * the account is deleted by hand within 30 days (see /delete-account).
 */
export async function POST(request: Request) {
  const auth = await requireMobileCustomer(request);
  if (auth.response) return auth.response;
  const body = await readJsonBody(request, 4_000);
  if ("response" in body) return body.response;
  const parsed = input.safeParse(body.value ?? {});
  if (!parsed.success) return mobileError("Keep the reason under 1,000 characters.", 400);
  let name: string | null = null;
  try {
    name = (await getCustomerPortal(auth.session.email)).customer?.name ?? null;
  } catch {
    name = null;
  }
  try {
    return mobileJson(await requestAccountDeletion({ email: auth.session.email, name, reason: parsed.data.reason, source: "app" }));
  } catch (error) {
    if (error instanceof DeletionRequestUnavailableError) return mobileError(error.message, 503);
    return mobileFailure(error, "The request wasn't sent. Try again, or email support@taprater.com.");
  }
}
