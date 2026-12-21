/** Public sales naming only; never rewrite historical order snapshots. */
export function shortProductTitle(title: string): string {
  let name = title.replace(/\s+/g, " ").trim()
    .replace(/\s*(?:—|–|-)\s*NFC\s*\+\s*QR(?: Code)?$/i, "")
    .replace(/\s+with (?:Your Logo(?: & QR Code)?|Logo, NFC & QR|NFC & QR)$/i, "")
    .replace(/\s*\|.*$/, "")
    .replace(/^Tap Rater\s+/i, "")
    .replace(/^(?:(?:Branded|Custom|QR)\s+)+/i, "");
  name = name.replace(/^(Review|Follow|Channel|Message|Connect) (Stand|Plate) for (.+)$/i,
    (_, action: string, format: string, platform: string) => `${platform.replace(/\s+Reviews$/i, "")} ${action} ${format}`);
  const names: Record<string, string> = {
    "Follow Us on Social Media Stand": "Social Media Follow Stand",
    "Check Our Information Stand": "Business Information Stand",
    "Explore Our Services Stand": "Business Services Stand",
    "Connect With Us Stand": "Business Contact Stand",
    "Book Your Next Visit Stand": "Appointment Booking Stand",
    "View Our Menu Stand": "Menu Stand",
    "Visit Our Website Stand": "Website Stand"
  };
  // Tripadvisor writes its name with a lower-case a.
  return `Custom ${(names[name] ?? name).replace(/TripAdvisor/g, "Tripadvisor")}`;
}

export function brandedProductTitle(title: string): string {
  return `${shortProductTitle(title)} with Your Logo — NFC + QR`;
}

export function productPageHeading(title: string): string {
  return `${shortProductTitle(title)} with NFC & QR`;
}

/** The root metadata template adds the Tap Rater brand once. */
export function brandedProductSeoTitle(title: string): string {
  return `${shortProductTitle(title)} with Logo, NFC & QR`;
}
