import { getSupabaseAdmin, hasSupabaseAdminConfig } from "@/lib/db";
import { saveContactRequest } from "@/lib/request-repository";
import { sendRequestNotification } from "@/lib/request-notifications";

/**
 * A request to delete a Tap Rater account. Nothing is deleted automatically: the request is saved with the
 * other support requests (admin Requests) and emailed to support, and the owner completes it by hand.
 * Uses the existing contact_requests table, so it needs no database change.
 */
export type DeletionRequest = { email: string; name?: string | null; reason?: string | null; source: "app" };

export class DeletionRequestUnavailableError extends Error {
  constructor() {
    super("Requests can't be saved right now. Email support@taprater.com to delete your account.");
    this.name = "DeletionRequestUnavailableError";
  }
}

export function deletionRequestMessage(input: DeletionRequest) {
  const reason = input.reason?.trim();
  return [
    "ACCOUNT DELETION REQUEST",
    `Sent from the Tap Rater ${input.source === "app" ? "phone app" : "website"} while signed in as ${input.email}, so the request comes from the account owner.`,
    "Delete within 30 days and email the account when it's done.",
    reason ? `Reason given: ${reason}` : "No reason given."
  ].join("\n");
}

export async function requestAccountDeletion(
  input: DeletionRequest,
  deps: { save?: typeof saveContactRequest; notify?: typeof sendRequestNotification; configured?: () => boolean; client?: () => unknown } = {}
) {
  const configured = deps.configured ?? hasSupabaseAdminConfig;
  if (!configured()) throw new DeletionRequestUnavailableError();
  const email = input.email.trim().toLowerCase();
  const name = input.name?.trim() && input.name.trim().length >= 2 ? input.name.trim().slice(0, 120) : email;
  const message = deletionRequestMessage({ ...input, email });
  await (deps.save ?? saveContactRequest)(((deps.client ?? getSupabaseAdmin)() as Parameters<typeof saveContactRequest>[0]), { name, email, message });
  // The request is saved even if the email can't be sent, so it still shows in admin Requests.
  await (deps.notify ?? sendRequestNotification)({ subject: "Account deletion request", rows: { Name: name, Email: email, Message: message } }).catch(() => undefined);
  return { requested: true as const };
}
