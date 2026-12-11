import { authorizedLink, liveDb, LiveReviewError } from '../google-business/live-review-core';
import { briefImage } from '../google-business/profile-photos';
import type { ReviewActor } from '../review-workspaces';

/**
 * Fetches one photo from the location's own website so the browser can turn it into a clean JPEG for the photo
 * library (most sites block other sites from reading their images directly). Only images the location's Post brief
 * scan found are fetched, only over https from public host names, and only real image files up to 8 MB.
 */
export const maxImageBytes = 8 * 1024 * 1024;
const imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const privateHost = /^(localhost|.*\.local|.*\.internal|\d{1,3}(\.\d{1,3}){3}|\[[0-9a-f:.]+\])$/i;
export const publicHttps = (value: string) => { try { const url = new URL(value); return url.protocol === 'https:' && !privateHost.test(url.hostname); } catch { return false; } };

export async function fetchBriefImage(actor: ReviewActor, businessId: string, url: string, sql = liveDb(), fetcher: typeof fetch = fetch) {
  await authorizedLink(actor, businessId, sql);
  const image = await briefImage(businessId, url, sql);
  if (!publicHttps(image.url)) throw new LiveReviewError('This photo’s link can’t be used.', 400);
  let response: Response;
  try { response = await fetcher(image.url, { redirect: 'follow', signal: AbortSignal.timeout(10_000), headers: { accept: 'image/jpeg,image/png,image/webp,image/gif' } }); }
  catch { throw new LiveReviewError('The website didn’t send this photo. Try again later.', 502); }
  if (!response.ok || (response.url && !publicHttps(response.url))) throw new LiveReviewError('The website didn’t send this photo. Try again later.', 502);
  const type = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!imageTypes.has(type)) throw new LiveReviewError('This file isn’t a photo that can be used (JPEG, PNG, WebP or GIF only).', 415);
  if (Number(response.headers.get('content-length') || 0) > maxImageBytes) throw new LiveReviewError('This photo is larger than 8 MB.', 413);
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength > maxImageBytes) throw new LiveReviewError('This photo is larger than 8 MB.', 413);
  return { bytes, type };
}
