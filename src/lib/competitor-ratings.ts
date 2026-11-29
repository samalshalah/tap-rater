import { z } from "zod";
import type { ReviewActor } from "./review-workspaces";
import { authorizedLink, clientFor, liveDb, LiveReviewError } from "./google-business/live-review-core";

export type RatedPlace = { placeId: string; name: string; rating: number | null; reviews: number; distanceKm: number | null };
export type CompetitorSnapshot = { takenAt: string; own: RatedPlace & { category: string | null }; competitors: RatedPlace[] };

const placeSchema = z.object({
  id: z.string(), displayName: z.object({ text: z.string() }).optional(), rating: z.number().optional(), userRatingCount: z.number().optional(),
  primaryType: z.string().optional(), primaryTypeDisplayName: z.object({ text: z.string() }).optional(), businessStatus: z.string().optional(),
  location: z.object({ latitude: z.number(), longitude: z.number() }).optional(),
});
const placesKey = (env: Record<string, string | undefined> = process.env) => env.GOOGLE_PLACES_API_KEY || env.GOOGLE_MAPS_API_KEY || env.GOOGLE_MAPS_PLATFORM_API_KEY || env.MAPS_PLATFORM_API_KEY || "";

export function distanceKm(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const rad = Math.PI / 180, dLat = (b.latitude - a.latitude) * rad, dLng = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLng / 2) ** 2;
  return 6371.0088 * 2 * Math.asin(Math.sqrt(h));
}

/** Own place details, then the 5 nearest open businesses of the same Google type (Places API, New). */
export async function fetchCompetitors(placeId: string, request: typeof fetch = fetch, key = placesKey()) {
  if (!key) throw new LiveReviewError("Google Places isn't configured, so nearby competitors can't be checked yet.", 503);
  const headers = { "X-Goog-Api-Key": key, "Content-Type": "application/json" };
  const ownResponse = await request(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, { headers: { ...headers, "X-Goog-FieldMask": "id,displayName,rating,userRatingCount,primaryType,primaryTypeDisplayName,location" }, signal: AbortSignal.timeout(8000), cache: "no-store" });
  if (!ownResponse.ok) throw new LiveReviewError("Google couldn't return this location's details. Try again later.", 502);
  const own = placeSchema.parse(await ownResponse.json());
  if (!own.location || !own.primaryType) throw new LiveReviewError("Google hasn't set a main category for this location yet, so there are no comparable competitors.", 409);
  const nearbyResponse = await request("https://places.googleapis.com/v1/places:searchNearby", {
    method: "POST", signal: AbortSignal.timeout(8000), cache: "no-store",
    headers: { ...headers, "X-Goog-FieldMask": "places.id,places.displayName,places.rating,places.userRatingCount,places.location,places.businessStatus" },
    body: JSON.stringify({ includedTypes: [own.primaryType], maxResultCount: 12, rankPreference: "DISTANCE", locationRestriction: { circle: { center: own.location, radius: 5000 } } }),
  });
  if (!nearbyResponse.ok) throw new LiveReviewError("Google couldn't list nearby businesses. Try again later.", 502);
  const places = z.object({ places: z.array(placeSchema).default([]) }).parse(await nearbyResponse.json()).places;
  const competitors = places.filter((p) => p.id !== own.id && (p.businessStatus ?? "OPERATIONAL") === "OPERATIONAL" && p.userRatingCount)
    .slice(0, 5).map((p): RatedPlace => ({ placeId: p.id, name: p.displayName?.text || "Nearby business", rating: p.rating ?? null, reviews: p.userRatingCount ?? 0, distanceKm: p.location ? Math.round(distanceKm(own.location!, p.location) * 10) / 10 : null }));
  return { own: { placeId: own.id, name: own.displayName?.text || "", rating: own.rating ?? null, reviews: own.userRatingCount ?? 0, distanceKm: 0, category: own.primaryTypeDisplayName?.text ?? null }, competitors };
}

const shape = (row: Record<string, unknown>): CompetitorSnapshot => ({ takenAt: new Date(row.taken_at as string).toISOString(), own: row.own as CompetitorSnapshot["own"], competitors: row.competitors as RatedPlace[] });

/** Latest snapshot; refreshed when older than 30 days, or on request at most once a day. */
export async function competitorRatings(actor: ReviewActor, businessId: string, refresh = false, sql = liveDb(), makeClient = clientFor, fetcher: typeof fetch = fetch): Promise<CompetitorSnapshot | null> {
  const link = await authorizedLink(actor, businessId, sql);
  const [latest] = await sql`SELECT taken_at,own,competitors FROM local_competitor_snapshots WHERE business_id=${businessId} ORDER BY taken_at DESC LIMIT 1`;
  const age = latest ? Date.now() - new Date(latest.taken_at as string).getTime() : Infinity;
  if (latest && !(age > 30 * 86_400_000 || (refresh && age > 86_400_000))) return shape(latest);
  if (!link.enabled) return latest ? shape(latest) : null;
  const pin = await (await makeClient(String(link.owner))).getMapAnchor(String(link.parent).split("/").slice(-2).join("/"));
  if (!pin.placeId) throw new LiveReviewError("Google hasn't published this location on Maps yet, so competitors can't be compared.", 409);
  const result = await fetchCompetitors(pin.placeId, fetcher);
  const [saved] = await sql`INSERT INTO local_competitor_snapshots (business_id,own,competitors) VALUES (${businessId},${JSON.stringify(result.own)}::jsonb,${JSON.stringify(result.competitors)}::jsonb) RETURNING taken_at,own,competitors`;
  return shape(saved);
}
