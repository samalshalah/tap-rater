import { randomUUID } from "node:crypto";
import { z } from "zod";
import { googleProfileEnabled } from "../business-optimization-feature";
import { getProductMediaBucket } from "../admin-media-storage";
import { sanitizeReviewPhoto } from "../product-review-photo";
import { getPublicSiteUrl } from "../public-site-url";
import type { ReviewActor } from "../review-workspaces";
import { GoogleBusinessError } from "./client";
import { authorizedLink, clientFor, liveDb, LiveReviewError } from "./live-review-core";

import { photoCategories, type ProfilePhoto } from "./profile-photo-labels";
export { photoCategories, type PhotoCategory, type ProfilePhoto } from "./profile-photo-labels";

export const photoAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("deletePhoto"), businessId: z.string().uuid(), id: z.string().uuid() }).strict(),
  z.object({ action: z.literal("addPhotoToGoogle"), businessId: z.string().uuid(), id: z.string().uuid() }).strict(),
]);

export async function listPhotos(actor: ReviewActor, businessId: string, sql = liveDb()) {
  const link = await authorizedLink(actor, businessId, sql);
  const photos = await sql`SELECT id,public_url,category,status,error,created_at,coalesce(to_jsonb(p)->>'label','') AS label FROM google_profile_photos p
    WHERE business_id=${businessId} AND customer_id=${link.customer_id} ORDER BY created_at DESC LIMIT 60`;
  return { photos: photos as ProfilePhoto[], publishingEnabled: googleProfileEnabled };
}

/** A website photo the location's own Post brief scan found, so the import can't be pointed at any other image. */
export async function briefImage(businessId: string, url: string, sql = liveDb()) {
  const [image] = await sql`SELECT img->>'url' AS url,coalesce(img->>'page','') AS page,coalesce(img->>'alt','') AS alt
    FROM location_post_briefs p CROSS JOIN LATERAL jsonb_array_elements(coalesce(p.images,'[]'::jsonb)) img
    WHERE p.business_id=${businessId} AND img->>'url'=${url} LIMIT 1`;
  if (!image) throw new LiveReviewError("This photo isn't in the location's website scan any more. Scan the website again.", 404);
  return { url: String(image.url), page: String(image.page), alt: String(image.alt) };
}

/** Stores a cleaned JPEG (no GPS or camera data) that Google can later fetch from a public link. */
export async function uploadPhoto(actor: ReviewActor, businessId: string, file: File, category: string, sql = liveDb(), sourceUrl = "") {
  const link = await authorizedLink(actor, businessId, sql);
  if (!link.enabled) throw new LiveReviewError("Google access is stopped for this location.");
  if (!Object.hasOwn(photoCategories, category)) throw new LiveReviewError("Choose a photo category.", 400);
  // Website imports keep where they came from (page and alt text), so the AI post agent can match photos to topics.
  const source = sourceUrl ? await briefImage(businessId, sourceUrl, sql) : null;
  if (source) {
    const [already] = await sql`SELECT id FROM google_profile_photos WHERE business_id=${businessId} AND source_url=${source.url}`;
    if (already) throw new LiveReviewError("This website photo is already in the library.", 409);
  }
  let bytes: ArrayBuffer;
  try { bytes = sanitizeReviewPhoto(await file.arrayBuffer()); }
  catch { throw new LiveReviewError("Choose a clear JPEG or phone photo up to 4 MB, at least 250 × 250 pixels.", 400); }
  const bucket = await getProductMediaBucket();
  if (!bucket) throw new LiveReviewError("Photo upload is temporarily unavailable. Try again shortly.", 503);
  const id = randomUUID(), key = `profile-photos/${businessId}/${id}.jpg`;
  await bucket.put(key, bytes, { httpMetadata: { contentType: "image/jpeg", cacheControl: "public, max-age=31536000, immutable" } });
  const url = new URL(`/api/media/profile-photo/${id}`, getPublicSiteUrl()).toString();
  if (source) await sql`INSERT INTO google_profile_photos (id,business_id,customer_id,storage_key,public_url,category,source_url,source_page,label)
    VALUES (${id},${businessId},${link.customer_id},${key},${url},${category},${source.url},${source.page.startsWith("https://") ? source.page : null},${source.alt.slice(0, 160) || null})`;
  else await sql`INSERT INTO google_profile_photos (id,business_id,customer_id,storage_key,public_url,category) VALUES (${id},${businessId},${link.customer_id},${key},${url},${category})`;
  return { id, public_url: url };
}

export async function mutatePhoto(actor: ReviewActor, input: z.infer<typeof photoAction>, sql = liveDb()) {
  const link = await authorizedLink(actor, input.businessId, sql);
  if (input.action === "deletePhoto") {
    const rows = await sql`DELETE FROM google_profile_photos WHERE id=${input.id} AND business_id=${input.businessId} AND customer_id=${link.customer_id}
      AND status IN ('saved','failed') RETURNING storage_key`;
    if (!rows.length) throw new LiveReviewError("This photo is on Google or being added. Remove it on Google instead.", 409);
    try { await (await getProductMediaBucket())?.delete?.(String(rows[0].storage_key)); } catch { /* The row is gone; storage cleanup can be retried by support. */ }
    return { deleted: true };
  }
  if (!googleProfileEnabled) throw new LiveReviewError("Adding photos to Google is off while this tool is paused. The photo is saved in Tap Rater.", 410);
  const rows = await sql`UPDATE google_profile_photos SET status='queued',error=NULL,updated_at=now() WHERE id=${input.id} AND business_id=${input.businessId}
    AND customer_id=${link.customer_id} AND status IN ('saved','failed') RETURNING id`;
  if (!rows.length) throw new LiveReviewError("This photo is already on Google or being added.", 409);
  return { queued: true };
}

/** Photos Google gets per location per 7 days. A steady trickle looks natural; a library dumped at once does not. */
export const photosPerWeek = 3;

/** Adds queued photos to Google (only while Google Profile tools are on), at most 3 per location a week. One attempt each. */
export async function publishQueuedPhotos(sql = liveDb(), makeClient = clientFor, released = googleProfileEnabled) {
  if (!released) return { published: 0, paused: true };
  // Oldest queued first per location, counting what that location already sent to Google this week. Rows another run
  // already took are skipped by the status check (Postgres re-checks it after waiting for the row lock).
  const due = await sql`UPDATE google_profile_photos p SET status='publishing',updated_at=now() FROM google_review_links l
    WHERE p.id IN (SELECT id FROM (
        SELECT q.id,q.updated_at,row_number() OVER (PARTITION BY q.business_id ORDER BY q.updated_at) AS turn,
          (SELECT count(*) FROM google_profile_photos r WHERE r.business_id=q.business_id AND r.status IN ('published','publishing') AND r.updated_at>now()-interval '7 days') AS sent
        FROM google_profile_photos q WHERE q.status='queued') waiting
      WHERE turn+sent<=${photosPerWeek} ORDER BY updated_at LIMIT 10)
      AND p.status='queued' AND l.business_id=p.business_id AND l.customer_id=p.customer_id AND l.enabled
    RETURNING p.id,p.public_url,p.category,l.owner,l.parent`;
  let published = 0;
  for (const photo of due) {
    try {
      const result = await (await makeClient(String(photo.owner))).createMedia(String(photo.parent), { sourceUrl: String(photo.public_url), category: String(photo.category) });
      await sql`UPDATE google_profile_photos SET status='published',google_name=${result.name},google_url=${result.googleUrl ?? null},error=NULL,updated_at=now() WHERE id=${photo.id} AND status='publishing'`;
      published++;
    } catch (error) {
      const message = error instanceof GoogleBusinessError && error.code === "reconnect" ? "Google sign-in expired. Reconnect Google, then try again."
        : "Google didn't confirm this photo. Check the profile on Google before adding it again.";
      await sql`UPDATE google_profile_photos SET status='failed',error=${message},updated_at=now() WHERE id=${photo.id} AND status='publishing'`;
    }
  }
  return { published, paused: false };
}
