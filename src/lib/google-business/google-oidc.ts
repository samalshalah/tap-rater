/**
 * Verifies the Google-signed ID token that Pub/Sub attaches to authenticated push requests
 * (Authorization: Bearer <JWT>). No shared secret: Google signs, we check the signature,
 * the audience (our endpoint URL), the sender (our service account) and the expiry.
 */
type Jwk = JsonWebKey & { kid?: string };
let keyCache: { keys: Jwk[]; until: number } | null = null;

const decode = (part: string) => JSON.parse(Buffer.from(part.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
const bytes = (part: string) => new Uint8Array(Buffer.from(part.replace(/-/g, "+").replace(/_/g, "/"), "base64"));

async function googleKeys(fetcher: typeof fetch, now: number) {
  if (keyCache && keyCache.until > now) return keyCache.keys;
  const response = await fetcher("https://www.googleapis.com/oauth2/v3/certs", { cache: "no-store", signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error("Google signing keys unavailable");
  const keys = ((await response.json()) as { keys?: Jwk[] }).keys ?? [];
  keyCache = { keys, until: now + 3_600_000 };
  return keys;
}

export function resetGoogleKeyCache() { keyCache = null; }

export async function verifyGoogleIdToken(token: string, expected: { audience: string; email: string }, fetcher: typeof fetch = fetch, now = Date.now()) {
  try {
    const [h, p, s] = token.split(".");
    if (!h || !p || !s) return false;
    const header = decode(h), payload = decode(p);
    if (header.alg !== "RS256" || !header.kid) return false;
    const jwk = (await googleKeys(fetcher, now)).find((k) => k.kid === header.kid);
    if (!jwk) return false;
    const key = await crypto.subtle.importKey("jwk", { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, bytes(s), new TextEncoder().encode(`${h}.${p}`));
    if (!valid) return false;
    const seconds = Math.floor(now / 1000);
    return ["https://accounts.google.com", "accounts.google.com"].includes(payload.iss)
      && payload.aud === expected.audience
      && typeof payload.exp === "number" && payload.exp + 60 > seconds
      && (typeof payload.iat !== "number" || payload.iat - 300 < seconds)
      && payload.email === expected.email && payload.email_verified === true;
  } catch {
    return false;
  }
}
