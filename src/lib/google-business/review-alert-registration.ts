/** The Google review alerts Tap Rater listens for. */
export const reviewNotificationTypes = ["NEW_REVIEW", "UPDATED_REVIEW"] as const;
/** Everything we register for: reviews, plus Google's own edits to a profile (profile change watch). */
export const alertNotificationTypes = [...reviewNotificationTypes, "GOOGLE_UPDATE"] as const;

type AlertClient = { updateNotificationSetting?: (account: string, topic: string, types: string[]) => Promise<unknown> };

/**
 * Best effort: point one Google account's review alerts at our Pub/Sub topic, so a newly connected
 * location gets instant alerts without an admin pressing "Turn on for all accounts". Never throws:
 * the routine review check still picks reviews up if Google refuses.
 */
export async function registerAccountAlerts(client: AlertClient, account: string, topic = process.env.GOOGLE_PUBSUB_TOPIC || "") {
  if (!topic || typeof client.updateNotificationSetting !== "function") return false;
  try {
    await client.updateNotificationSetting(account, topic, [...alertNotificationTypes]);
    return true;
  } catch (error) {
    // Only Google's uppercase reason code, never its raw message.
    const reason = error && typeof error === "object" && "reason" in error && typeof error.reason === "string" ? error.reason : "unknown";
    console.warn(`Review alerts not registered for a Google account: ${reason}`);
    return false;
  }
}
