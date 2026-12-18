import { createHash, timingSafeEqual } from "node:crypto";
import { getDeviceUrl } from "@/lib/admin-devices";
import { liveDb } from "@/lib/google-business/live-review-core";
import { bearerToken, mobileError } from "@/lib/mobile-api";
import { createSessionToken, parseSessionToken } from "@/lib/session-token";

/**
 * The owner's sign-in for the app's stand encoder. It is separate from client sign-in and only
 * works on /api/mobile/v1/admin/*. Changing ADMIN_PASSWORD or ADMIN_SESSION_SECRET signs every phone out.
 */
export const adminMobileTokenTtlMs = 7 * 24 * 60 * 60 * 1000;

type Sql = ReturnType<typeof liveDb>;

function ownerEmail() {
  return process.env.ADMIN_EMAIL?.trim().toLowerCase() || null;
}

/** The signing key includes a hash of the admin password, so a new password ends every old token. */
function adminMobileSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  const password = process.env.ADMIN_PASSWORD;
  if (!secret || !password) return null;
  return `${secret}:${createHash("sha256").update(password).digest("hex")}`;
}

export function adminLoginConfigured() {
  return Boolean(ownerEmail() && adminMobileSecret());
}

export function ownerPasswordMatches(email: string, password: string) {
  const expected = process.env.ADMIN_PASSWORD ?? "";
  const actual = Buffer.from(password);
  const wanted = Buffer.from(expected);
  return email.trim().toLowerCase() === ownerEmail() && expected.length > 0 && actual.length === wanted.length && timingSafeEqual(actual, wanted);
}

export function adminMobileTokenResponse(issuedAt = Date.now()) {
  const email = ownerEmail();
  const secret = adminMobileSecret();
  if (!email || !secret) throw new Error("Admin login is not configured.");
  return { token: createSessionToken("admin-mobile", email, issuedAt, secret), expiresAt: new Date(issuedAt + adminMobileTokenTtlMs).toISOString(), email };
}

/** The owner, or a 401. Client tokens never pass. */
export function requireMobileAdmin(request: Request): Response | null {
  const session = parseSessionToken(bearerToken(request), "admin-mobile", adminMobileSecret() ?? undefined, adminMobileTokenTtlMs);
  if (!session || session.email !== ownerEmail()) return mobileError("Sign in as the owner to continue.", 401, "OWNER_SIGN_IN_REQUIRED");
  return null;
}

/** Postgres "undefined column": DB 3 (nfc_tag_uid, nfc_locked_at) hasn't been run yet. */
export const encoderColumnsMissing = (error: unknown) => (error as { code?: string })?.code === "42703";

export class EncoderUnavailableError extends Error {
  constructor() {
    super("The stand encoder isn't set up yet.");
    this.name = "EncoderUnavailableError";
  }
}

/** NFC tag UIDs as the app reads them (hex, with or without separators), stored as plain uppercase hex. */
export function normalizeTagUid(value: unknown) {
  if (typeof value !== "string") return null;
  const uid = value.replace(/[\s:-]/g, "").toUpperCase();
  return /^[0-9A-F]{8,20}$/.test(uid) ? uid : null;
}

export type EncoderDevice = { id: string; deviceCode: string; url: string; productType: string; label: string | null; tagUid: string | null; createdAt: string | null };

/** Unactivated stands whose tags aren't locked yet, oldest first: the next ones to program. */
export async function getUnencodedDevices(sql: Sql = liveDb()): Promise<EncoderDevice[]> {
  try {
    const rows = await sql`SELECT id, device_code, product_type, label, nfc_tag_uid, created_at FROM devices
      WHERE status = 'unactivated' AND nfc_locked_at IS NULL ORDER BY created_at ASC NULLS LAST, device_code ASC LIMIT 100`;
    return rows.map((row) => ({
      id: String(row.id),
      deviceCode: String(row.device_code),
      url: getDeviceUrl(String(row.device_code)),
      productType: String(row.product_type),
      label: row.label ? String(row.label) : null,
      tagUid: row.nfc_tag_uid ? String(row.nfc_tag_uid) : null,
      createdAt: row.created_at ? new Date(String(row.created_at)).toISOString() : null
    }));
  } catch (error) {
    if (encoderColumnsMissing(error)) throw new EncoderUnavailableError();
    throw error;
  }
}

export type EncodeResult =
  | { ok: true; deviceCode: string; tagUid: string; locked: boolean }
  | { ok: false; status: 404 | 409; message: string };

/**
 * Records the tag the app wrote. A locked stand can't be changed here, and one tag can't belong to two stands
 * (the unique index from DB 3 backs this up).
 */
export async function recordEncodedTag(id: string, tagUid: string, locked: boolean, sql: Sql = liveDb()): Promise<EncodeResult> {
  try {
    const rows = await sql`UPDATE devices SET nfc_tag_uid = ${tagUid}, nfc_locked_at = CASE WHEN ${locked}::boolean THEN now() ELSE NULL END, updated_at = now()
      WHERE id = ${id}::uuid AND nfc_locked_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM devices other WHERE other.nfc_tag_uid = ${tagUid} AND other.id <> ${id}::uuid)
      RETURNING device_code`;
    if (rows[0]) return { ok: true, deviceCode: String(rows[0].device_code), tagUid, locked };
    const [device] = await sql`SELECT nfc_locked_at FROM devices WHERE id = ${id}::uuid`;
    if (!device) return { ok: false, status: 404, message: "That stand wasn't found." };
    if (device.nfc_locked_at) return { ok: false, status: 409, message: "That stand's tag is already locked." };
    return { ok: false, status: 409, message: "This tag is already recorded on another stand." };
  } catch (error) {
    if (encoderColumnsMissing(error)) throw new EncoderUnavailableError();
    if ((error as { code?: string })?.code === "23505") return { ok: false, status: 409, message: "This tag is already recorded on another stand." };
    throw error;
  }
}
